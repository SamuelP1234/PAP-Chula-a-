import { Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { APP_GUARD } from '@nestjs/core';
import { ThrottlerGuard, ThrottlerModule } from '@nestjs/throttler';
import { validateEnv } from './config/env';
import { PrismaModule } from './database/prisma.module';
import { EmailModule } from './modules/notifications/email/email.module';
import { AuthModule } from './modules/auth/auth.module';
import { UsersModule } from './modules/users/users.module';
import { HealthModule } from './modules/health/health.module';
import { VehiclesModule } from './modules/vehicles/vehicles.module';
import { RefuellingsModule } from './modules/refuellings/refuellings.module';
import { GarageModule } from './modules/garage/garage.module';
import { FuelModule } from './modules/fuel/fuel.module';
import { RidesModule } from './modules/rides/rides.module';
import { RoadwatchModule } from './modules/roadwatch/roadwatch.module';
import { AdminModule } from './modules/admin/admin.module';
import { DashboardModule } from './modules/dashboard/dashboard.module';
import { NotificationsModule } from './modules/notifications/notifications.module';
import { GeoModule } from './modules/geo/geo.module';

@Module({
  imports: [
    ConfigModule.forRoot({
      isGlobal: true,
      cache: true,
      envFilePath: ['.env', '../../.env'],
      validate: validateEnv,
    }),
    ThrottlerModule.forRoot([
      {
        name: 'default',
        ttl: 60_000,
        limit: 100,
      },
    ]),
    PrismaModule,
    EmailModule,
    AuthModule,
    UsersModule,
    HealthModule,
    VehiclesModule,
    RefuellingsModule,
    GarageModule,
    FuelModule,
    RidesModule,
    RoadwatchModule,
    AdminModule,
    DashboardModule,
    NotificationsModule,
    GeoModule,
  ],
  providers: [
    {
      provide: APP_GUARD,
      useClass: ThrottlerGuard,
    },
  ],
})
export class AppModule {}
