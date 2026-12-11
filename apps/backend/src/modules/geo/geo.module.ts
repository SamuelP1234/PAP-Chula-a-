import { Module } from '@nestjs/common';
import { AuthModule } from '../auth/auth.module';
import { GeoController } from './geo.controller';
import { OrsRoutingProvider, ROUTING_PROVIDER } from './routing.provider';

@Module({
  imports: [AuthModule],
  controllers: [GeoController],
  providers: [{ provide: ROUTING_PROVIDER, useClass: OrsRoutingProvider }],
  exports: [{ provide: ROUTING_PROVIDER, useClass: OrsRoutingProvider }],
})
export class GeoModule {}
