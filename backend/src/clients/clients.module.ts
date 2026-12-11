import { Module } from '@nestjs/common';
import { ClientsController } from './clients.controller';
import { ClientsService } from './clients.service';
import { PartnersController } from './partners.controller';
import { DirectoryService } from './directory.service';

@Module({ controllers: [ClientsController, PartnersController], providers: [ClientsService, DirectoryService], exports: [ClientsService, DirectoryService] })
export class ClientsModule {}
