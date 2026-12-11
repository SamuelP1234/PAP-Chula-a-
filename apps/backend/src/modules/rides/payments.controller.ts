import {
  Body,
  Controller,
  Headers,
  HttpCode,
  HttpStatus,
  Param,
  Post,
  UseGuards,
} from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import type { Payment } from '@chula/shared-types';
import {
  paymentCorrectSchema,
  paymentCreateSchema,
  paymentPartialSchema,
  reasonSchema,
  type PaymentCorrectInput,
  type PaymentCreateInput,
  type PaymentPartialInput,
  type ReasonInput,
} from '@chula/shared-validation';
import { CurrentUser, type AuthenticatedUser } from '../../common/current-user.decorator';
import { IdempotencyService } from '../../common/idempotency.service';
import { ZodValidationPipe } from '../../common/zod-validation.pipe';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';
import { PaymentsService } from './payments.service';

@ApiTags('payments')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard)
@Controller('payments')
export class PaymentsController {
  constructor(
    private readonly payments: PaymentsService,
    private readonly idempotency: IdempotencyService,
  ) {}

  @Post()
  async declare(
    @CurrentUser() user: AuthenticatedUser,
    @Body(new ZodValidationPipe(paymentCreateSchema)) body: PaymentCreateInput,
    @Headers('idempotency-key') key?: string,
  ): Promise<Payment> {
    const idempotencyKey = this.idempotency.requireKey(key);
    const result = await this.idempotency.execute<Payment>(
      user.id,
      'POST /payments',
      idempotencyKey,
      body,
      async () => ({
        status: HttpStatus.CREATED,
        body: await this.payments.declare(user.id, body),
      }),
    );
    return result.body;
  }

  @Post(':id/confirm')
  @HttpCode(HttpStatus.OK)
  async confirm(
    @CurrentUser() user: AuthenticatedUser,
    @Param('id') id: string,
    @Headers('idempotency-key') key?: string,
  ): Promise<Payment> {
    const idempotencyKey = this.idempotency.requireKey(key);
    const result = await this.idempotency.execute<Payment>(
      user.id,
      `POST /payments/${id}/confirm`,
      idempotencyKey,
      {},
      async () => ({ status: HttpStatus.OK, body: await this.payments.confirm(user.id, id) }),
    );
    return result.body;
  }

  @Post(':id/partial')
  async partial(
    @CurrentUser() user: AuthenticatedUser,
    @Param('id') id: string,
    @Body(new ZodValidationPipe(paymentPartialSchema)) body: PaymentPartialInput,
  ): Promise<Payment> {
    return this.payments.partial(user.id, id, body);
  }

  @Post(':id/reject')
  reject(
    @CurrentUser() user: AuthenticatedUser,
    @Param('id') id: string,
    @Body(new ZodValidationPipe(reasonSchema)) body: ReasonInput,
  ): Promise<Payment> {
    return this.payments.reject(user.id, id, body.reason);
  }

  @Post(':id/correct')
  correct(
    @CurrentUser() user: AuthenticatedUser,
    @Param('id') id: string,
    @Body(new ZodValidationPipe(paymentCorrectSchema)) body: PaymentCorrectInput,
  ): Promise<Payment> {
    return this.payments.correct(user.id, id, body);
  }

  @Post(':id/cancel')
  cancel(
    @CurrentUser() user: AuthenticatedUser,
    @Param('id') id: string,
    @Body(new ZodValidationPipe(reasonSchema)) body: ReasonInput,
  ): Promise<Payment> {
    return this.payments.cancelPayment(user.id, id, body.reason);
  }
}
