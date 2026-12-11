import { BadRequestException, Body, Controller, Get, HttpCode, NotFoundException, Param, ParseIntPipe, ParseUUIDPipe, Post, Put, Query, Req, Res } from '@nestjs/common';
import type { Request, Response } from 'express';
import { IsBoolean, IsInt, IsString, Matches, MaxLength, Min } from 'class-validator';
import type { AuthUser } from '../auth/auth.types';
import { CurrentUser } from '../auth/decorators';
import { AREAS, type Area, OpsService } from './ops.service';

class AssignDto { @IsString() @Matches(/^[a-f0-9]{32}$/) deviceId: string; @IsInt() @Min(1) lineId: number; }
class OnDto { @IsBoolean() enabled: boolean; }
class SoundDto { @IsString() @MaxLength(200) sound: string; }

// Écrans d'exploitation d'un client. Lecture : GET ops/<écran>. Les actions
// sont peu nombreuses et ciblées, chacune tracée dans le journal.
@Controller('clients/:id/ops')
export class OpsController {
  constructor(private ops: OpsService) {}

  @Get(':area')
  read(@CurrentUser() u: AuthUser, @Param('id', ParseUUIDPipe) id: string, @Param('area') area: string, @Query('user') user?: string) {
    if (!(AREAS as readonly string[]).includes(area)) throw new NotFoundException();
    if (area === 'keys' && user) { if (!/^[0-9a-f-]{36}$/.test(user)) throw new BadRequestException(); return this.ops.keysFor(u, id, user); }
    return this.ops.read(u, id, area as Area);
  }

  @Post('prov/assign') @HttpCode(200)
  assign(@CurrentUser() u: AuthUser, @Param('id', ParseUUIDPipe) id: string, @Body() b: AssignDto, @Req() r: Request) { return this.ops.assign(u, id, b.deviceId, b.lineId, r.ip ?? ''); }

  @Post('keys/:user/blf') @HttpCode(200)
  blf(@CurrentUser() u: AuthUser, @Param('id', ParseUUIDPipe) id: string, @Param('user', ParseUUIDPipe) user: string, @Req() r: Request) { return this.ops.autoBlf(u, id, user, r.ip ?? ''); }

  @Put('pres/:user/dnd')
  dnd(@CurrentUser() u: AuthUser, @Param('id', ParseUUIDPipe) id: string, @Param('user', ParseUUIDPipe) user: string, @Body() b: OnDto, @Req() r: Request) { return this.ops.setDnd(u, id, user, b.enabled, r.ip ?? ''); }

  @Put('perm/:perm')
  perm(@CurrentUser() u: AuthUser, @Param('id', ParseUUIDPipe) id: string, @Param('perm', ParseIntPipe) perm: number, @Body() b: OnDto, @Req() r: Request) { return this.ops.setPerm(u, id, perm, b.enabled, r.ip ?? ''); }

  @Put('rec/announce')
  announce(@CurrentUser() u: AuthUser, @Param('id', ParseUUIDPipe) id: string, @Body() b: SoundDto, @Req() r: Request) { return this.ops.setAnnounce(u, id, b.sound, r.ip ?? ''); }

  @Put('rec/rules/:k')
  recRule(@CurrentUser() u: AuthUser, @Param('id', ParseUUIDPipe) id: string, @Param('k') k: string, @Body() b: OnDto, @Req() r: Request) {
    if (k !== 'in' && k !== 'out') throw new NotFoundException();
    return this.ops.setRecRule(u, id, k, b.enabled, r.ip ?? '');
  }

  @Get('rec/:cdr/:rec')
  async media(@CurrentUser() u: AuthUser, @Param('id', ParseUUIDPipe) id: string, @Param('cdr', ParseIntPipe) cdr: number, @Param('rec', ParseUUIDPipe) rec: string, @Req() r: Request, @Res() res: Response) {
    const f = await this.ops.recording(u, id, cdr, rec, r.ip ?? '');
    res.set({ 'Content-Type': /^audio\//.test(f.type) ? f.type : 'audio/wav', 'Cache-Control': 'no-store', 'Content-Disposition': 'inline' });
    res.send(f.body);
  }

  @Put('alerts/:k')
  alert(@CurrentUser() u: AuthUser, @Param('id', ParseUUIDPipe) id: string, @Param('k') k: string, @Body() b: OnDto, @Req() r: Request) { return this.ops.setAlert(u, id, k, b.enabled, r.ip ?? ''); }
}

