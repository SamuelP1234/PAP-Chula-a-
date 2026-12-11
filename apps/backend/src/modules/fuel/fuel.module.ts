import { Module } from '@nestjs/common';
import { AuthModule } from '../auth/auth.module';
import { NotificationsModule } from '../notifications/notifications.module';
import { RidesModule } from '../rides/rides.module';
import { DgegFuelSource, FUEL_PRICE_SOURCE } from './dgeg-fuel.source';
import { FavoritesController } from './favorites.controller';
import { FavoritesService, PriceAlertsService } from './favorites.service';
import { FuelStationsController } from './fuel-stations.controller';
import { FuelStationsService } from './fuel-stations.service';
import { FuelSyncService } from './fuel-sync.service';

@Module({
  imports: [AuthModule, RidesModule, NotificationsModule],
  controllers: [FuelStationsController, FavoritesController],
  providers: [
    FuelStationsService,
    FuelSyncService,
    FavoritesService,
    PriceAlertsService,
    DgegFuelSource,
    { provide: FUEL_PRICE_SOURCE, useExisting: DgegFuelSource },
  ],
  exports: [FuelStationsService, FuelSyncService, PriceAlertsService],
})
export class FuelModule {}
