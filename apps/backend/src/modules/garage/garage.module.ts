import { Module } from '@nestjs/common';
import { AuthModule } from '../auth/auth.module';
import { VehiclesModule } from '../vehicles/vehicles.module';
import { DocumentsService } from './documents.service';
import { ExpensesService } from './expenses.service';
import { GarageController } from './garage.controller';
import { MaintenanceService } from './maintenance.service';

@Module({
  imports: [AuthModule, VehiclesModule],
  controllers: [GarageController],
  providers: [ExpensesService, MaintenanceService, DocumentsService],
})
export class GarageModule {}
