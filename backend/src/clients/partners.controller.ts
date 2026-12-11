import { Body, Controller, Get, HttpCode, Param, ParseUUIDPipe, Patch, Post, Req } from '@nestjs/common';
import type { Request } from 'express';
import { IsOptional, IsString, Length, Matches } from 'class-validator';
import { PrismaService } from '../prisma/prisma.service';
import type { AuthUser } from '../auth/auth.types';
import { CurrentUser } from '../auth/decorators';
import { DirectoryService } from './directory.service';

export const SYNAPSE_ID = /^[A-Za-z0-9_-]{0,64}$/;
const COLOR = /^#[0-9A-Fa-f]{6}$/;

class CreatePartnerDto {
  @IsString() @Length(2, 80) name: string;
  @IsString() @Matches(COLOR) color: string;
  @IsOptional() @IsString() @Matches(SYNAPSE_ID) synapseId?: string;
}
class UpdatePartnerDto {
  @IsOptional() @IsString() @Length(2, 80) name?: string;
  @IsOptional() @IsString() @Matches(COLOR) color?: string;
  @IsOptional() @IsString() @Matches(SYNAPSE_ID) synapseId?: string;
}

@Controller('partners')
export class PartnersController {
  constructor(private prisma: PrismaService, private dir: DirectoryService) {}

  @Get()
  list(@CurrentUser() u: AuthUser) {
    return this.prisma.partner.findMany({
      where: u.kind === 'PARTNER' ? { id: u.partnerId ?? '' } : {},
      select: { id: true, name: true, slug: true, color: true, synapseId: u.kind === 'GC', _count: { select: { clients: true } } },
      orderBy: { name: 'asc' },
    });
  }

  @Post() @HttpCode(200)
  create(@CurrentUser() u: AuthUser, @Body() b: CreatePartnerDto, @Req() r: Request) { return this.dir.createPartner(u, b, r.ip ?? ''); }

  @Patch(':id')
  update(@CurrentUser() u: AuthUser, @Param('id', ParseUUIDPipe) id: string, @Body() b: UpdatePartnerDto, @Req() r: Request) { return this.dir.updatePartner(u, id, b, r.ip ?? ''); }
}
