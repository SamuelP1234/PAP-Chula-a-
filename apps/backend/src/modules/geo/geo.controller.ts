import { Controller, Get, Query, UseGuards } from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { ApiException } from '../../common/api-exception';
import { HttpStatus } from '@nestjs/common';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';
import { ROUTING_PROVIDER, RoutingUnavailableError, type RoutingProvider } from './routing.provider';
import { Inject } from '@nestjs/common';

@ApiTags('geo')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard)
@Controller('geo')
export class GeoController {
  constructor(@Inject(ROUTING_PROVIDER) private readonly routing: RoutingProvider) {}

  @Get('search')
  async search(@Query('q') q?: string) {
    const query = (q ?? '').trim();
    if (query.length < 2) {
      throw new ApiException('VALIDATION_ERROR', HttpStatus.BAD_REQUEST, 'Indique uma pesquisa com pelo menos 2 caracteres.');
    }
    if (!this.routing.isConfigured()) throw new RoutingUnavailableError();
    const results = await this.routing.geocode(query);
    return { data: results };
  }
}
