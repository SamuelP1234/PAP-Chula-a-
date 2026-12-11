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
import type { Vehicle } from '@chula/shared-types';
import {
  vehicleSchema,
  vehicleUpdateSchema,
  type VehicleInput,
  type VehicleUpdateInput,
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
import { JwtAuthGuard } from '../auth/jwt-auth.guard';
import { VehiclesService } from './vehicles.service';

@ApiTags('vehicles')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard)
@Controller('vehicles')
export class VehiclesController {
  constructor(
    private readonly vehicles: VehiclesService,
    private readonly config: ConfigService,
  ) {}

  @Get()
  list(
    @CurrentUser() user: AuthenticatedUser,
    @Query('includeInactive') includeInactive?: string,
  ): Promise<Vehicle[]> {
    return this.vehicles.list(user.id, includeInactive === 'true');
  }

  @Post()
  create(
    @CurrentUser() user: AuthenticatedUser,
    @Body(new ZodValidationPipe(vehicleSchema)) body: VehicleInput,
  ): Promise<Vehicle> {
    return this.vehicles.create(user.id, body);
  }

  @Get(':id')
  get(@CurrentUser() user: AuthenticatedUser, @Param('id') id: string): Promise<Vehicle> {
    return this.vehicles.get(user.id, id);
  }

  @Patch(':id')
  update(
    @CurrentUser() user: AuthenticatedUser,
    @Param('id') id: string,
    @Body(new ZodValidationPipe(vehicleUpdateSchema)) body: VehicleUpdateInput,
  ): Promise<Vehicle> {
    return this.vehicles.update(user.id, id, body);
  }

  @Delete(':id')
  @HttpCode(HttpStatus.NO_CONTENT)
  async remove(
    @CurrentUser() user: AuthenticatedUser,
    @Param('id') id: string,
  ): Promise<void> {
    await this.vehicles.remove(user.id, id);
  }

  @Post(':id/photo')
  @UseInterceptors(
    FileInterceptor('file', {
      storage: memoryStorage(),
      limits: { fileSize: MAX_PHOTO_BYTES },
    }),
  )
  async uploadPhoto(
    @CurrentUser() user: AuthenticatedUser,
    @Param('id') id: string,
    @UploadedFile() file: { buffer: Buffer; size: number } | undefined,
  ): Promise<Vehicle> {
    const uploadsDir = this.config.get<string>('UPLOADS_DIR', 'uploads');
    const path = await saveValidatedPhoto(uploadsDir, user.id, file);
    return this.vehicles.setPhoto(user.id, id, path);
  }

  @Get(':id/photo')
  async getPhoto(
    @CurrentUser() user: AuthenticatedUser,
    @Param('id') id: string,
    @Res() response: Response,
  ): Promise<void> {
    const uploadsDir = this.config.get<string>('UPLOADS_DIR', 'uploads');
    const path = await this.vehicles.photoPath(user.id, id);
    if (!path) {
      throw new ApiException('PHOTO_NOT_FOUND', HttpStatus.NOT_FOUND, 'Foto não encontrada.');
    }
    const file = await readPhotoFile(uploadsDir, path);
    response.setHeader('Content-Type', contentTypeForPhoto(path));
    response.send(file);
  }

  @Post(':id/main')
  @HttpCode(HttpStatus.OK)
  setMain(@CurrentUser() user: AuthenticatedUser, @Param('id') id: string): Promise<Vehicle> {
    return this.vehicles.setMain(user.id, id);
  }

  @Post(':id/activate')
  @HttpCode(HttpStatus.OK)
  activate(@CurrentUser() user: AuthenticatedUser, @Param('id') id: string): Promise<Vehicle> {
    return this.vehicles.activate(user.id, id);
  }
}
