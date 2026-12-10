// Cree (ou reinitialise) un compte GC. Le mot de passe est genere ici, affiche
// UNE seule fois, et seule son empreinte Argon2 est stockee.
//   docker compose exec backend node dist/seed/create-admin.js prenom.nom@gc.fr "Prénom Nom"
import { PrismaClient } from '@prisma/client';
import { randomBytes } from 'node:crypto';
import { AuthService } from '../auth/auth.service';

async function main() {
  const [email, name] = process.argv.slice(2);
  if (!email || !name) { console.error('Usage : create-admin <email> "<Nom>"'); process.exit(1); }
  const prisma = new PrismaClient();
  const password = randomBytes(18).toString('base64url');
  const passwordHash = await AuthService.hashPassword(password);
  await prisma.user.upsert({
    where: { email: email.toLowerCase() },
    create: { email: email.toLowerCase(), name, kind: 'GC', passwordHash },
    update: { passwordHash, failedLogins: 0, lockedUntil: null, totpEnabled: false, totpSecretEnc: null },
  });
  await prisma.session.updateMany({ where: { user: { email: email.toLowerCase() } }, data: { revokedAt: new Date() } });
  await prisma.auditLog.create({ data: { actorName: 'Installation', action: `Compte créé ou réinitialisé : ${email.toLowerCase()}` } });
  console.log(`Compte ${email} prêt. Mot de passe (affiché une seule fois) : ${password}`);
  await prisma.$disconnect();
}
main();
