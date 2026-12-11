import {
  Body,
  Controller,
  Get,
  Param,
  Patch,
  Post,
  Query,
  Res,
  UseGuards,
} from '@nestjs/common';
import type { Response } from 'express';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import type { Ride } from '@chula/shared-types';
import {
  cancelRideSchema,
  costPreviewSchema,
  rideCreateSchema,
  rideSearchSchema,
  rideUpdateSchema,
  type CostPreviewInput,
  type ReasonInput,
  type RideCreateInput,
  type RideSearch,
  type RideUpdateInput,
} from '@chula/shared-validation';
import { CurrentUser, type AuthenticatedUser } from '../../common/current-user.decorator';
import { ZodValidationPipe } from '../../common/zod-validation.pipe';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';
import { PaymentsService } from './payments.service';
import { RidesService } from './rides.service';

@ApiTags('rides')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard)
@Controller('rides')
export class RidesController {
  constructor(
    private readonly rides: RidesService,
    private readonly payments: PaymentsService,
  ) {}

  @Get()
  search(
    @CurrentUser() user: AuthenticatedUser,
    @Query(new ZodValidationPipe(rideSearchSchema)) query: RideSearch,
  ): Promise<Ride[]> {
    return this.rides.search(user.id, query);
  }

  @Get('mine')
  mine(@CurrentUser() user: AuthenticatedUser) {
    return this.rides.mine(user.id);
  }

  @Post()
  create(
    @CurrentUser() user: AuthenticatedUser,
    @Body(new ZodValidationPipe(rideCreateSchema)) body: RideCreateInput,
  ): Promise<Ride> {
    return this.rides.create(user.id, body);
  }

  @Get(':id')
  get(@CurrentUser() user: AuthenticatedUser, @Param('id') id: string): Promise<Ride> {
    return this.rides.getById(user.id, id);
  }

  @Patch(':id')
  update(
    @CurrentUser() user: AuthenticatedUser,
    @Param('id') id: string,
    @Body(new ZodValidationPipe(rideUpdateSchema)) body: RideUpdateInput,
  ): Promise<Ride> {
    return this.rides.update(user.id, id, body);
  }

  @Post(':id/cancel')
  cancel(
    @CurrentUser() user: AuthenticatedUser,
    @Param('id') id: string,
    @Body(new ZodValidationPipe(cancelRideSchema)) body: ReasonInput,
  ): Promise<Ride> {
    return this.rides.cancel(user.id, id, body.reason);
  }

  @Post(':id/cost-estimate/preview')
  preview(
    @CurrentUser() user: AuthenticatedUser,
    @Param('id') id: string,
    @Body(new ZodValidationPipe(costPreviewSchema)) body: CostPreviewInput,
  ) {
    return this.rides.previewCost(user.id, id, body);
  }

  @Get(':id/payments/summary.pdf')
  async summaryPdf(
    @CurrentUser() user: AuthenticatedUser,
    @Param('id') id: string,
    @Res() response: Response,
  ): Promise<void> {
    const pdf = await this.payments.summaryPdf(user.id, id);
    response.setHeader('Content-Type', 'application/pdf');
    response.setHeader('Content-Disposition', 'attachment; filename="chula-resumo-viagem.pdf"');
    response.send(pdf);
  }

  @Get(':id/costs')
  costs(
    @CurrentUser() user: AuthenticatedUser,
    @Param('id') id: string,
    @Query('history') history?: string,
  ) {
    return this.payments.costsForRide(user.id, id, history === 'true');
  }
}
