import { Module } from '@nestjs/common';
import { AuthModule } from '../auth/auth.module';
import { RefuellingsModule } from '../refuellings/refuellings.module';
import { DashboardController } from './dashboard.controller';
import { DashboardService } from './dashboard.service';

@Module({
  imports: [AuthModule, RefuellingsModule],
  controllers: [DashboardController],
  providers: [DashboardService],
})
export class DashboardModule {}
