import { Module } from '@nestjs/common';
import { ClientsController } from './clients.controller';
import { ClientsService } from './clients.service';
import { PartnersController } from './partners.controller';

@Module({ controllers: [ClientsController, PartnersController], providers: [ClientsService] })
export class ClientsModule {}
