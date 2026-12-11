import { Controller, Get, Param, Query, UseGuards } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import type {
  FuelPriceView,
  FuelStationListResponse,
  FuelStationSummary,
} from '@chula/shared-types';
import {
  fuelStationPricesQuerySchema,
  fuelStationSearchSchema,
  type FuelStationPricesQuery,
  type FuelStationSearch,
} from '@chula/shared-validation';
import { ZodValidationPipe } from '../../common/zod-validation.pipe';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';
import { FuelStationsService } from './fuel-stations.service';

@ApiTags('fuel-stations')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard)
@Controller('fuel-stations')
export class FuelStationsController {
  constructor(private readonly stations: FuelStationsService) {}

  @Get()
  @ApiOperation({ summary: 'Pesquisar postos (raio, texto, marca, combustível; ordenação preço/distância)' })
  search(
    @Query(new ZodValidationPipe(fuelStationSearchSchema)) query: FuelStationSearch,
  ): Promise<FuelStationListResponse> {
    return this.stations.search(query);
  }

  @Get(':id')
  @ApiOperation({ summary: 'Detalhe do posto com preços mais recentes e proveniência' })
  getById(@Param('id') id: string): Promise<FuelStationSummary> {
    return this.stations.getById(id);
  }

  @Get(':id/prices')
  @ApiOperation({ summary: 'Preços mais recentes do posto, opcionalmente por combustível' })
  getPrices(
    @Param('id') id: string,
    @Query(new ZodValidationPipe(fuelStationPricesQuerySchema)) query: FuelStationPricesQuery,
  ): Promise<FuelPriceView[]> {
    return this.stations.getPrices(id, query);
  }
}
