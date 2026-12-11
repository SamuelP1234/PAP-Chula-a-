import {
  Body,
  Controller,
  Get,
  Headers,
  HttpCode,
  HttpStatus,
  Param,
  Post,
  UseGuards,
} from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import type { Booking } from '@chula/shared-types';
import {
  bookingRequestSchema,
  reasonSchema,
  type BookingRequestInput,
  type ReasonInput,
} from '@chula/shared-validation';
import { CurrentUser, type AuthenticatedUser } from '../../common/current-user.decorator';
import { IdempotencyService } from '../../common/idempotency.service';
import { ZodValidationPipe } from '../../common/zod-validation.pipe';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';
import { BookingsService } from './bookings.service';
import { PaymentsService } from './payments.service';

@ApiTags('bookings')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard)
@Controller()
export class BookingsController {
  constructor(
    private readonly bookings: BookingsService,
    private readonly payments: PaymentsService,
    private readonly idempotency: IdempotencyService,
  ) {}

  @Post('rides/:rideId/bookings/requests')
  request(
    @CurrentUser() user: AuthenticatedUser,
    @Param('rideId') rideId: string,
    @Body(new ZodValidationPipe(bookingRequestSchema)) body: BookingRequestInput,
  ): Promise<Booking> {
    return this.bookings.request(user.id, rideId, body);
  }

  @Get('rides/:rideId/bookings')
  list(
    @CurrentUser() user: AuthenticatedUser,
    @Param('rideId') rideId: string,
  ): Promise<Booking[]> {
    return this.bookings.listForRide(user.id, rideId);
  }

  @Get('bookings/:id')
  get(@CurrentUser() user: AuthenticatedUser, @Param('id') id: string): Promise<Booking> {
    return this.bookings.getForUser(user.id, id);
  }

  @Post('bookings/:id/accept')
  @HttpCode(HttpStatus.OK)
  async accept(
    @CurrentUser() user: AuthenticatedUser,
    @Param('id') id: string,
    @Headers('idempotency-key') key?: string,
  ) {
    const idempotencyKey = this.idempotency.requireKey(key);
    const result = await this.idempotency.execute(
      user.id,
      `POST /bookings/${id}/accept`,
      idempotencyKey,
      {},
      async () => {
        const accepted = await this.bookings.accept(user.id, id);
        return {
          status: HttpStatus.OK,
          body: {
            status: 'ACCEPTED',
            bookingId: accepted.booking.id,
            costVersion: accepted.costVersion,
            costShareCents: accepted.costShareCents,
            costShareEur: accepted.costShareCents / 100,
            currency: accepted.currency,
            booking: accepted.booking,
          },
        };
      },
    );
    return result.body;
  }

  @Post('bookings/:id/reject')
  async reject(
    @CurrentUser() user: AuthenticatedUser,
    @Param('id') id: string,
    @Body() body?: { reason?: string },
  ): Promise<Booking> {
    return this.bookings.reject(user.id, id, body?.reason);
  }

  @Post('bookings/:id/cancel')
  cancel(
    @CurrentUser() user: AuthenticatedUser,
    @Param('id') id: string,
    @Body(new ZodValidationPipe(reasonSchema)) body: ReasonInput,
  ): Promise<Booking> {
    return this.bookings.cancel(user.id, id, body.reason);
  }

  @Get('bookings/:id/balance')
  balance(@CurrentUser() user: AuthenticatedUser, @Param('id') id: string) {
    return this.payments.balanceForBooking(user.id, id);
  }

  @Post('bookings/:id/remind')
  @HttpCode(HttpStatus.OK)
  remind(@CurrentUser() user: AuthenticatedUser, @Param('id') id: string) {
    return this.payments.remind(user.id, id);
  }

  @Get('bookings/:id/costs')
  costs(@CurrentUser() user: AuthenticatedUser, @Param('id') id: string) {
    return this.payments.costsForBooking(user.id, id);
  }
}
