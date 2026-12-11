import {
  Body,
  Controller,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  Post,
  Query,
  UseGuards,
} from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import {
  notificationListQuerySchema,
  notificationPrefsSchema,
  pushTokenSchema,
  type NotificationListQuery,
  type NotificationPrefsInput,
  type PushTokenInput,
} from '@chula/shared-validation';
import { CurrentUser, type AuthenticatedUser } from '../../common/current-user.decorator';
import { ZodValidationPipe } from '../../common/zod-validation.pipe';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';
import { NotificationsService } from './notifications.service';

@ApiTags('notifications')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard)
@Controller('notifications')
export class NotificationsController {
  constructor(private readonly notifications: NotificationsService) {}

  @Get()
  list(
    @CurrentUser() user: AuthenticatedUser,
    @Query(new ZodValidationPipe(notificationListQuerySchema)) query: NotificationListQuery,
  ) {
    return this.notifications.list(user.id, query);
  }

  @Post(':id/read')
  markRead(@CurrentUser() user: AuthenticatedUser, @Param('id') id: string) {
    return this.notifications.markRead(user.id, id);
  }

  @Get('prefs')
  prefs(@CurrentUser() user: AuthenticatedUser) {
    return this.notifications.prefs(user.id);
  }

  @Post('prefs')
  updatePrefs(
    @CurrentUser() user: AuthenticatedUser,
    @Body(new ZodValidationPipe(notificationPrefsSchema)) body: NotificationPrefsInput,
  ) {
    return this.notifications.updatePrefs(user.id, body);
  }

  @Post('push-tokens')
  @HttpCode(HttpStatus.NO_CONTENT)
  async registerPushToken(
    @CurrentUser() user: AuthenticatedUser,
    @Body(new ZodValidationPipe(pushTokenSchema)) body: PushTokenInput,
  ): Promise<void> {
    await this.notifications.registerPushToken(user.id, body.token, body.platform);
  }
}
