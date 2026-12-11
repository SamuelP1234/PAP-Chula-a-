import { Module } from '@nestjs/common';
import { IdempotencyService } from '../../common/idempotency.service';
import { AuthModule } from '../auth/auth.module';
import { RefuellingsModule } from '../refuellings/refuellings.module';
import { VehiclesModule } from '../vehicles/vehicles.module';
import { NotificationsModule } from '../notifications/notifications.module';
import { GeoModule } from '../geo/geo.module';
import { BookingsController } from './bookings.controller';
import { BookingsService } from './bookings.service';
import { CostsService } from './costs.service';
import { PaymentsController } from './payments.controller';
import { PaymentsService } from './payments.service';
import { RidesController } from './rides.controller';
import { RidesService } from './rides.service';

@Module({
  imports: [AuthModule, VehiclesModule, RefuellingsModule, NotificationsModule, GeoModule],
  controllers: [RidesController, BookingsController, PaymentsController],
  providers: [
    RidesService,
    BookingsService,
    PaymentsService,
    CostsService,
    IdempotencyService,
  ],
  exports: [RidesService, BookingsService, PaymentsService, CostsService],
})
export class RidesModule {}
