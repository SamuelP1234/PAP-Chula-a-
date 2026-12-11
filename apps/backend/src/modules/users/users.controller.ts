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
  Res,
  UploadedFile,
  UseGuards,
  UseInterceptors,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { FileInterceptor } from '@nestjs/platform-express';
import { memoryStorage } from 'multer';
import type { Response } from 'express';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import type { AuthUser } from '@chula/shared-types';
import {
  changePasswordSchema,
  deleteAccountSchema,
  updateProfileSchema,
  type DeleteAccountInput,
  type UpdateProfileInput,
} from '@chula/shared-validation';
import { CurrentUser, type AuthenticatedUser } from '../../common/current-user.decorator';
import {
  MAX_PHOTO_BYTES,
  contentTypeForPhoto,
  readPhotoFile,
  saveValidatedPhoto,
} from '../../common/photo-storage';
import { ApiException } from '../../common/api-exception';
import { ZodValidationPipe } from '../../common/zod-validation.pipe';
import { AuthService } from '../auth/auth.service';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';
import { UsersService, type SessionSummary } from './users.service';

@ApiTags('users')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard)
@Controller('users')
export class UsersController {
  constructor(
    private readonly users: UsersService,
    private readonly auth: AuthService,
    private readonly config: ConfigService,
  ) {}

  @Get('me')
  me(@CurrentUser() user: AuthenticatedUser): Promise<AuthUser> {
    return this.users.getAuthUser(user.id);
  }

  @Patch('me')
  updateMe(
    @CurrentUser() user: AuthenticatedUser,
    @Body(new ZodValidationPipe(updateProfileSchema)) body: UpdateProfileInput,
  ): Promise<AuthUser> {
    return this.users.updateProfile(user.id, body);
  }

  @Post('me/photo')
  @UseInterceptors(
    FileInterceptor('file', {
      storage: memoryStorage(),
      limits: { fileSize: MAX_PHOTO_BYTES },
    }),
  )
  async uploadPhoto(
    @CurrentUser() user: AuthenticatedUser,
    @UploadedFile() file: { buffer: Buffer; size: number } | undefined,
  ): Promise<AuthUser> {
    const uploadsDir = this.config.get<string>('UPLOADS_DIR', 'uploads');
    const path = await saveValidatedPhoto(uploadsDir, user.id, file);
    return this.users.setProfilePhoto(user.id, path);
  }

  @Get('me/photo')
  async getPhoto(
    @CurrentUser() user: AuthenticatedUser,
    @Res() response: Response,
  ): Promise<void> {
    const uploadsDir = this.config.get<string>('UPLOADS_DIR', 'uploads');
    const path = await this.users.profilePhotoPath(user.id);
    if (!path) {
      throw new ApiException('PHOTO_NOT_FOUND', HttpStatus.NOT_FOUND, 'Foto não encontrada.');
    }
    const file = await readPhotoFile(uploadsDir, path);
    response.setHeader('Content-Type', contentTypeForPhoto(path));
    response.send(file);
  }

  @Patch('me/password')
  @HttpCode(HttpStatus.NO_CONTENT)
  async changePassword(
    @CurrentUser() user: AuthenticatedUser,
    @Body(new ZodValidationPipe(changePasswordSchema))
    body: { currentPassword: string; newPassword: string },
  ): Promise<void> {
    await this.auth.changePassword(user.id, user.sessionId, body.currentPassword, body.newPassword);
  }

  @Get('me/sessions')
  sessions(@CurrentUser() user: AuthenticatedUser): Promise<SessionSummary[]> {
    return this.users.listSessions(user.id, user.sessionId);
  }

  @Get('me/activity')
  activity(
    @CurrentUser() user: AuthenticatedUser,
    @Query('type') type?: string,
  ): Promise<Array<Record<string, unknown>>> {
    return this.users.activityTimeline(user.id, type);
  }

  @Get('me/export')
  async exportMe(@CurrentUser() user: AuthenticatedUser): Promise<Record<string, unknown>> {
    return this.users.exportOwnData(user.id);
  }

  @Delete('me')
  @HttpCode(HttpStatus.NO_CONTENT)
  async deleteMe(
    @CurrentUser() user: AuthenticatedUser,
    @Body(new ZodValidationPipe(deleteAccountSchema)) body: DeleteAccountInput,
  ): Promise<void> {
    await this.users.deleteOwnAccount(user.id, body);
  }

  @Delete('me/sessions/:id')
  @HttpCode(HttpStatus.NO_CONTENT)
  async revokeSession(
    @CurrentUser() user: AuthenticatedUser,
    @Param('id') sessionId: string,
  ): Promise<void> {
    await this.users.revokeSession(user.id, sessionId);
  }
}
