import { Controller, Get, HttpCode, Param, ParseUUIDPipe, Post, Req } from '@nestjs/common';
import type { Request } from 'express';
import type { AuthUser } from '../auth/auth.types';
import { CurrentUser } from '../auth/decorators';
import { ClientsService } from './clients.service';

const DEV = /^[a-f0-9]{32}$/;

@Controller('clients')
export class ClientsController {
  constructor(private clients: ClientsService) {}

  @Get() list(@CurrentUser() u: AuthUser) { return this.clients.list(u); }

  @Get(':id')
  async one(@CurrentUser() u: AuthUser, @Param('id', ParseUUIDPipe) id: string) {
    const c = await this.clients.get(u, id);
    return { id: c.id, name: c.name, city: c.city, mainNumber: c.mainNumber, partner: { id: c.partner.id, name: c.partner.name, color: c.partner.color }, internalNote: u.kind === 'GC' ? c.internalNote : null };
  }

  @Get(':id/postes') postes(@CurrentUser() u: AuthUser, @Param('id', ParseUUIDPipe) id: string) { return this.clients.postes(u, id); }
  @Get(':id/utilisateurs') users(@CurrentUser() u: AuthUser, @Param('id', ParseUUIDPipe) id: string) { return this.clients.users(u, id); }

  @Post(':id/postes/:deviceId/:action')
  @HttpCode(200)
  action(@CurrentUser() u: AuthUser, @Param('id', ParseUUIDPipe) id: string, @Param('deviceId') deviceId: string, @Param('action') action: string, @Req() req: Request) {
    if (!DEV.test(deviceId) || !['synchronize', 'autoprov'].includes(action)) return { ok: false };
    return this.clients.deviceAction(u, id, deviceId, action as 'synchronize' | 'autoprov', req.ip ?? '');
  }
}
