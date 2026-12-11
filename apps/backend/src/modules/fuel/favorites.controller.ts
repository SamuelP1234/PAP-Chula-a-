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
  UseGuards,
} from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import {
  favoriteCreateSchema,
  priceAlertCreateSchema,
  priceAlertUpdateSchema,
  type FavoriteCreateInput,
  type PriceAlertCreateInput,
  type PriceAlertUpdateInput,
} from '@chula/shared-validation';
import { CurrentUser, type AuthenticatedUser } from '../../common/current-user.decorator';
import { ZodValidationPipe } from '../../common/zod-validation.pipe';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';
import { FavoritesService, PriceAlertsService } from './favorites.service';

@ApiTags('favorites')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard)
@Controller()
export class FavoritesController {
  constructor(
    private readonly favorites: FavoritesService,
    private readonly alerts: PriceAlertsService,
  ) {}

  @Post('favorites')
  add(
    @CurrentUser() user: AuthenticatedUser,
    @Body(new ZodValidationPipe(favoriteCreateSchema)) body: FavoriteCreateInput,
  ) {
    return this.favorites.add(user.id, body);
  }

  @Delete('favorites/:targetKind/:targetId')
  @HttpCode(HttpStatus.NO_CONTENT)
  async remove(
    @CurrentUser() user: AuthenticatedUser,
    @Param('targetKind') targetKind: FavoriteCreateInput['targetKind'],
    @Param('targetId') targetId: string,
  ): Promise<void> {
    await this.favorites.remove(user.id, targetKind, targetId);
  }

  @Get('favorites')
  list(@CurrentUser() user: AuthenticatedUser) {
    return this.favorites.list(user.id);
  }

  @Post('price-alerts')
  createAlert(
    @CurrentUser() user: AuthenticatedUser,
    @Body(new ZodValidationPipe(priceAlertCreateSchema)) body: PriceAlertCreateInput,
  ) {
    return this.alerts.create(user.id, body);
  }

  @Get('price-alerts')
  listAlerts(@CurrentUser() user: AuthenticatedUser) {
    return this.alerts.list(user.id);
  }

  @Patch('price-alerts/:id')
  updateAlert(
    @CurrentUser() user: AuthenticatedUser,
    @Param('id') id: string,
    @Body(new ZodValidationPipe(priceAlertUpdateSchema)) body: PriceAlertUpdateInput,
  ) {
    return this.alerts.update(user.id, id, body);
  }

  @Delete('price-alerts/:id')
  @HttpCode(HttpStatus.NO_CONTENT)
  async removeAlert(@CurrentUser() user: AuthenticatedUser, @Param('id') id: string): Promise<void> {
    await this.alerts.remove(user.id, id);
  }
}
