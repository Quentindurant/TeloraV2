import { Controller, Get, Query } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import type { AuthUser } from '../auth/auth.types';
import { CurrentUser } from '../auth/decorators';
import { AuditService } from './audit.service';
import { assertInScope } from '../common/scope';

@Controller('audit')
export class AuditController {
  constructor(private audit: AuditService, private prisma: PrismaService) {}

  // Journal des actions. Un partenaire ne lit que celui de ses clients, sans
  // les actions purement internes (connexions des comptes GC, etc.).
  @Get()
  async list(@CurrentUser() user: AuthUser, @Query('clientId') clientId?: string) {
    if (clientId) {
      const c = await this.prisma.client.findUnique({ where: { id: clientId } });
      assertInScope(user, c);
      const rows = await this.audit.list({ clientId });
      return user.kind === 'PARTNER' ? rows.map((r) => ({ ...r, actorName: 'Équipe support', ip: null })) : rows;
    }
    if (user.kind === 'PARTNER') {
      const ids = (await this.prisma.client.findMany({ where: { partnerId: user.partnerId ?? '' }, select: { id: true } })).map((c) => c.id);
      const rows = await this.audit.list({ clientId: { in: ids } });
      return rows.map((r) => ({ ...r, actorName: 'Équipe support', ip: null }));
    }
    return this.audit.list({});
  }
}
