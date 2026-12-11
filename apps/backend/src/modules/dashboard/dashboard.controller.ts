import { Controller, Get, Query, UseGuards } from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { dashboardMonthSchema, type DashboardMonthQuery } from '@chula/shared-validation';
import { CurrentUser, type AuthenticatedUser } from '../../common/current-user.decorator';
import { ZodValidationPipe } from '../../common/zod-validation.pipe';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';
import { DashboardService } from './dashboard.service';

@ApiTags('dashboard')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard)
@Controller('dashboard')
export class DashboardController {
  constructor(private readonly dashboard: DashboardService) {}

  @Get('summary')
  summary(
    @CurrentUser() user: AuthenticatedUser,
    @Query(new ZodValidationPipe(dashboardMonthSchema)) query: DashboardMonthQuery,
  ) {
    return this.dashboard.summary(user.id, query.month);
  }

  @Get('recommendations')
  recommendations(@CurrentUser() user: AuthenticatedUser) {
    return this.dashboard.recommendations(user.id);
  }
}
