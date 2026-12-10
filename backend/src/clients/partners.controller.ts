import { Controller, Get } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import type { AuthUser } from '../auth/auth.types';
import { CurrentUser } from '../auth/decorators';

@Controller('partners')
export class PartnersController {
  constructor(private prisma: PrismaService) {}
  @Get()
  list(@CurrentUser() u: AuthUser) {
    return this.prisma.partner.findMany({
      where: u.kind === 'PARTNER' ? { id: u.partnerId ?? '' } : {},
      select: { id: true, name: true, slug: true, color: true, _count: { select: { clients: true } } },
      orderBy: { name: 'asc' },
    });
  }
}
