import { Module } from '@nestjs/common';
import { ClientsModule } from '../clients/clients.module';
import { OpsController } from './ops.controller';
import { OpsService } from './ops.service';

@Module({ imports: [ClientsModule], controllers: [OpsController], providers: [OpsService] })
export class OpsModule {}
