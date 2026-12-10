import { HttpException, HttpStatus, Injectable, UnauthorizedException } from '@nestjs/common';
import { hash, verify } from '@node-rs/argon2';
import { authenticator } from 'otplib';
import { toDataURL } from 'qrcode';
import { createHash, randomBytes } from 'node:crypto';
import { PrismaService } from '../prisma/prisma.service';
import { AuditService } from '../audit/audit.service';
import { open, seal } from '../common/secret-box';
import type { AuthUser } from './auth.types';

const MAX_FAILS = 5;
const LOCK_MS = 15 * 60 * 1000;
const SESSION_MS = 12 * 60 * 60 * 1000;
// Empreinte factice : on verifie toujours un mot de passe, meme pour une
// adresse inconnue, pour que le temps de reponse ne revele pas qui a un compte.
let dummyHash: string | null = null;

authenticator.options = { window: 1 };

@Injectable()
export class AuthService {
  constructor(private prisma: PrismaService, private audit: AuditService) {}

  static hashPassword(p: string) {
    return hash(p, { memoryCost: 19456, timeCost: 2, parallelism: 1 });
  }

  async login(email: string, password: string, ip: string, ua: string) {
    const user = await this.prisma.user.findUnique({ where: { email: email.toLowerCase().trim() } });
    dummyHash ??= await AuthService.hashPassword(randomBytes(16).toString('hex'));
    const locked = !!user?.lockedUntil && user.lockedUntil.getTime() > Date.now();
    const ok = await verify(user?.passwordHash ?? dummyHash, password).catch(() => false);

    if (!user || !user.active || locked || !ok) {
      if (user && !locked) {
        const fails = user.failedLogins + 1;
        await this.prisma.user.update({
          where: { id: user.id },
          data: { failedLogins: fails, lockedUntil: fails >= MAX_FAILS ? new Date(Date.now() + LOCK_MS) : null },
        });
      }
      await this.audit.log({ actorId: user?.id, actorName: user?.name ?? email, action: 'Connexion refusée', ip, ok: false, after: locked ? { raison: 'compte verrouillé' } : undefined });
      // Un seul message pour tous les cas : rien ne dit si l'adresse existe.
      throw new UnauthorizedException('Adresse ou mot de passe incorrect');
    }

    await this.prisma.user.update({ where: { id: user.id }, data: { failedLogins: 0, lockedUntil: null } });
    const token = randomBytes(32).toString('base64url');
    await this.prisma.session.create({
      data: { userId: user.id, tokenHash: createHash('sha256').update(token).digest('hex'), ip, userAgent: ua.slice(0, 300), expiresAt: new Date(Date.now() + SESSION_MS) },
    });
    return { token, next: user.totpEnabled ? 'code' : 'setup' as 'code' | 'setup' };
  }

  async setupTotp(u: AuthUser) {
    const user = await this.prisma.user.findUniqueOrThrow({ where: { id: u.id } });
    if (user.totpEnabled) throw new HttpException('Double authentification déjà configurée', HttpStatus.CONFLICT);
    const secret = authenticator.generateSecret(20);
    await this.prisma.user.update({ where: { id: u.id }, data: { totpSecretEnc: seal(secret) } });
    const uri = authenticator.keyuri(user.email, 'Telora', secret);
    return { qr: await toDataURL(uri, { margin: 1, width: 220 }), secret };
  }

  async verifyTotp(u: AuthUser, code: string, ip: string) {
    const user = await this.prisma.user.findUniqueOrThrow({ where: { id: u.id } });
    if (!user.totpSecretEnc) throw new UnauthorizedException('Configure d’abord la double authentification');
    const valid = authenticator.check(code, open(user.totpSecretEnc));
    if (!valid) {
      const fails = user.failedLogins + 1;
      await this.prisma.user.update({ where: { id: user.id }, data: { failedLogins: fails, lockedUntil: fails >= MAX_FAILS ? new Date(Date.now() + LOCK_MS) : null } });
      if (fails >= MAX_FAILS) await this.prisma.session.updateMany({ where: { userId: user.id, revokedAt: null }, data: { revokedAt: new Date() } });
      await this.audit.log({ actorId: user.id, actorName: user.name, action: 'Code de double authentification refusé', ip, ok: false });
      throw new UnauthorizedException('Code incorrect');
    }
    await this.prisma.$transaction([
      this.prisma.user.update({ where: { id: user.id }, data: { totpEnabled: true, failedLogins: 0, lastLoginAt: new Date() } }),
      this.prisma.session.update({ where: { id: u.sessionId }, data: { mfaPassed: true } }),
    ]);
    await this.audit.log({ actorId: user.id, actorName: user.name, action: user.totpEnabled ? 'Connexion' : 'Double authentification activée, connexion', ip });
  }

  async logout(u: AuthUser, ip: string) {
    await this.prisma.session.update({ where: { id: u.sessionId }, data: { revokedAt: new Date() } });
    await this.audit.log({ actorId: u.id, actorName: u.name, action: 'Déconnexion', ip });
  }
}
