import { Module } from '@nestjs/common';
import { AuthModule } from '../auth/auth.module';
import { RoadwatchModule } from '../roadwatch/roadwatch.module';
import { AdminController, ReportsController } from './admin.controller';
import { AdminService } from './admin.service';
import { RolesGuard } from '../../common/roles.guard';

@Module({
  imports: [AuthModule, RoadwatchModule],
  controllers: [AdminController, ReportsController],
  providers: [AdminService, RolesGuard],
  exports: [AdminService],
})
export class AdminModule {}
