import { Module } from '@nestjs/common';
import { AuthModule } from '../auth/auth.module';
import { VehiclesModule } from '../vehicles/vehicles.module';
import { RefuellingsController } from './refuellings.controller';
import { RefuellingsService } from './refuellings.service';

@Module({
  imports: [AuthModule, VehiclesModule],
  controllers: [RefuellingsController],
  providers: [RefuellingsService],
  exports: [RefuellingsService],
})
export class RefuellingsModule {}
