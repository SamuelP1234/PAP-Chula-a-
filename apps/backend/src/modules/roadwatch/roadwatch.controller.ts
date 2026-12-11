import {
  Body,
  Controller,
  Get,
  Param,
  Post,
  Query,
  UseGuards,
} from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import type { RoadEvent } from '@chula/shared-types';
import {
  roadEventCreateSchema,
  roadEventFeedbackSchema,
  roadEventSearchSchema,
  type RoadEventCreateInput,
  type RoadEventFeedbackInput,
  type RoadEventSearch,
} from '@chula/shared-validation';
import { CurrentUser, type AuthenticatedUser } from '../../common/current-user.decorator';
import { ZodValidationPipe } from '../../common/zod-validation.pipe';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';
import { RoadEventsService } from './road-events.service';

@ApiTags('road-events')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard)
@Controller('road-events')
export class RoadEventsController {
  constructor(private readonly events: RoadEventsService) {}

  @Get()
  list(
    @CurrentUser() user: AuthenticatedUser,
    @Query(new ZodValidationPipe(roadEventSearchSchema)) query: RoadEventSearch,
  ): Promise<RoadEvent[]> {
    return this.events.list(user.id, query);
  }

  @Post()
  create(
    @CurrentUser() user: AuthenticatedUser,
    @Body(new ZodValidationPipe(roadEventCreateSchema)) body: RoadEventCreateInput,
  ): Promise<RoadEvent> {
    return this.events.create(user.id, body);
  }

  @Get(':id')
  get(@CurrentUser() user: AuthenticatedUser, @Param('id') id: string): Promise<RoadEvent> {
    return this.events.getById(user.id, id);
  }

  @Post(':id/feedback')
  feedback(
    @CurrentUser() user: AuthenticatedUser,
    @Param('id') id: string,
    @Body(new ZodValidationPipe(roadEventFeedbackSchema)) body: RoadEventFeedbackInput,
  ): Promise<RoadEvent> {
    return this.events.feedback(user.id, id, body);
  }
}
