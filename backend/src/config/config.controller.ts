import { Body, Controller, Delete, Get, HttpCode, Param, ParseUUIDPipe, Post, Put, Query, Req } from '@nestjs/common';
import type { Request } from 'express';
import { IsArray, IsIn, IsObject, IsOptional, IsString, Matches, MaxLength } from 'class-validator';
import type { AuthUser } from '../auth/auth.types';
import { CurrentUser } from '../auth/decorators';
import { ConfigService } from './config.service';

class DraftDto { @IsObject() data: any; }
class PublishDto { @IsOptional() @IsArray() changes?: { s: string; l: string }[]; }
class CloseDto { @IsIn(['1h', '14', 'dem', 'man']) until: string; @IsOptional() @IsString() @MaxLength(200) sound?: string; }

// Configuration d'un client : lecture (publiée et brouillon), brouillon,
// publication vers Wazo, versions, fermeture immédiate et sons.
@Controller('clients/:id')
export class ConfigController {
  constructor(private cfg: ConfigService) {}

  @Get('config') get(@CurrentUser() u: AuthUser, @Param('id', ParseUUIDPipe) id: string) { return this.cfg.get(u, id); }
  @Put('draft') draft(@CurrentUser() u: AuthUser, @Param('id', ParseUUIDPipe) id: string, @Body() b: DraftDto) { return this.cfg.saveDraft(u, id, b.data); }
  @Delete('draft') discard(@CurrentUser() u: AuthUser, @Param('id', ParseUUIDPipe) id: string, @Req() r: Request) { return this.cfg.discard(u, id, r.ip ?? ''); }
  @Post('publish') @HttpCode(200) publish(@CurrentUser() u: AuthUser, @Param('id', ParseUUIDPipe) id: string, @Body() b: PublishDto, @Req() r: Request) { return this.cfg.publish(u, id, b.changes ?? [], r.ip ?? ''); }
  @Post('versions/:vid/restore') @HttpCode(200) restore(@CurrentUser() u: AuthUser, @Param('id', ParseUUIDPipe) id: string, @Param('vid', ParseUUIDPipe) vid: string, @Req() r: Request) { return this.cfg.restore(u, id, vid, r.ip ?? ''); }
  @Post('closure') @HttpCode(200) close(@CurrentUser() u: AuthUser, @Param('id', ParseUUIDPipe) id: string, @Body() b: CloseDto, @Req() r: Request) { return this.cfg.close(u, id, b.until, b.sound ?? null, r.ip ?? ''); }
  @Delete('closure') reopen(@CurrentUser() u: AuthUser, @Param('id', ParseUUIDPipe) id: string, @Req() r: Request) { return this.cfg.reopen(u, id, r.ip ?? ''); }

  @Post('sounds') @HttpCode(200)
  upload(@CurrentUser() u: AuthUser, @Param('id', ParseUUIDPipe) id: string, @Query('kind') kind: string, @Query('name') name: string, @Body() body: Buffer, @Req() r: Request) {
    return this.cfg.upload(u, id, kind === 'moh' ? 'moh' : 'ann', String(name ?? 'son').slice(0, 120), body, r.ip ?? '');
  }
  @Delete('sounds/:sid') removeSound(@CurrentUser() u: AuthUser, @Param('id', ParseUUIDPipe) id: string, @Param('sid') sid: string, @Req() r: Request) {
    if (!/^(m|s):[\w./ -]{1,200}$/.test(sid)) return { ok: false };
    return this.cfg.removeSound(u, id, sid, r.ip ?? '');
  }
}
