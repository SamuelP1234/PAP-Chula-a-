import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  Patch,
  Post,
  Query,
  UseGuards,
} from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import type { ConsumptionSummary, Refuelling } from '@chula/shared-types';
import {
  dateRangeSchema,
  refuellingCorrectionSchema,
  refuellingListQuerySchema,
  refuellingSchema,
  type DateRange,
  type RefuellingCorrectionInput,
  type RefuellingInput,
  type RefuellingListQuery,
} from '@chula/shared-validation';
import { CurrentUser, type AuthenticatedUser } from '../../common/current-user.decorator';
import { ZodValidationPipe } from '../../common/zod-validation.pipe';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';
import { RefuellingsService } from './refuellings.service';

@ApiTags('refuellings')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard)
@Controller()
export class RefuellingsController {
  constructor(private readonly refuellings: RefuellingsService) {}

  @Get('vehicles/:vehicleId/refuellings')
  list(
    @CurrentUser() user: AuthenticatedUser,
    @Param('vehicleId') vehicleId: string,
    @Query(new ZodValidationPipe(refuellingListQuerySchema)) query: RefuellingListQuery,
  ): Promise<Refuelling[]> {
    return this.refuellings.list(user.id, vehicleId, query);
  }

  @Post('vehicles/:vehicleId/refuellings')
  create(
    @CurrentUser() user: AuthenticatedUser,
    @Param('vehicleId') vehicleId: string,
    @Body(new ZodValidationPipe(refuellingSchema)) body: RefuellingInput,
  ): Promise<Refuelling> {
    return this.refuellings.create(user.id, vehicleId, body);
  }

  @Get('vehicles/:vehicleId/consumption')
  consumption(
    @CurrentUser() user: AuthenticatedUser,
    @Param('vehicleId') vehicleId: string,
    @Query(new ZodValidationPipe(dateRangeSchema)) query: DateRange,
  ): Promise<ConsumptionSummary> {
    return this.refuellings.consumption(user.id, vehicleId, query);
  }

  @Patch('refuellings/:id')
  correct(
    @CurrentUser() user: AuthenticatedUser,
    @Param('id') id: string,
    @Body(new ZodValidationPipe(refuellingCorrectionSchema)) body: RefuellingCorrectionInput,
  ): Promise<Refuelling> {
    return this.refuellings.correct(user.id, id, body);
  }

  @Delete('refuellings/:id')
  @HttpCode(HttpStatus.NO_CONTENT)
  async remove(
    @CurrentUser() user: AuthenticatedUser,
    @Param('id') id: string,
  ): Promise<void> {
    await this.refuellings.remove(user.id, id);
  }

  @Get('refuellings/:id/corrections')
  corrections(@CurrentUser() user: AuthenticatedUser, @Param('id') id: string) {
    return this.refuellings.listCorrections(user.id, id);
  }
}
