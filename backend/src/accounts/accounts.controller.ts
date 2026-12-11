import { Body, Controller, Get, HttpCode, Param, ParseUUIDPipe, Post, Put, Req } from '@nestjs/common';
import type { Request } from 'express';
import { IsBoolean, IsEmail, IsIn, IsOptional, IsString, IsUUID, Length, MaxLength } from 'class-validator';
import type { AuthUser } from '../auth/auth.types';
import { CurrentUser } from '../auth/decorators';
import { AccountsService } from './accounts.service';

class CreateDto {
  @IsString() @Length(2, 100) name: string;
  @IsEmail() @MaxLength(200) email: string;
  @IsIn(['GC', 'PARTNER']) kind: 'GC' | 'PARTNER';
  @IsOptional() @IsUUID() partnerId?: string;
}
class ActiveDto { @IsBoolean() active: boolean; }

@Controller('accounts')
export class AccountsController {
  constructor(private accounts: AccountsService) {}
  @Get() list(@CurrentUser() u: AuthUser) { return this.accounts.list(u); }
  @Post() @HttpCode(200) create(@CurrentUser() u: AuthUser, @Body() b: CreateDto, @Req() r: Request) { return this.accounts.create(u, b, r.ip ?? ''); }
  @Post(':id/link') @HttpCode(200) relink(@CurrentUser() u: AuthUser, @Param('id', ParseUUIDPipe) id: string, @Req() r: Request) { return this.accounts.relink(u, id, r.ip ?? ''); }
  @Put(':id/active') setActive(@CurrentUser() u: AuthUser, @Param('id', ParseUUIDPipe) id: string, @Body() b: ActiveDto, @Req() r: Request) { return this.accounts.setActive(u, id, b.active, r.ip ?? ''); }
}
