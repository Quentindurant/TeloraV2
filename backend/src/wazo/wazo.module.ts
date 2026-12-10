import { Global, Module } from '@nestjs/common';
import { WazoService } from './wazo.service';

@Global()
@Module({ providers: [WazoService], exports: [WazoService] })
export class WazoModule {}
