import { Module } from '@nestjs/common';
import { AuthModule } from '../auth/auth.module';
import { RoadEventsController } from './roadwatch.controller';
import { RoadEventsService } from './road-events.service';

@Module({
  imports: [AuthModule],
  controllers: [RoadEventsController],
  providers: [RoadEventsService],
  exports: [RoadEventsService],
})
export class RoadwatchModule {}
