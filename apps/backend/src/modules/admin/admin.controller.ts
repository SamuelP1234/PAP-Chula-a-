import {
  Body,
  Controller,
  Get,
  Param,
  Patch,
  Post,
  Query,
  UseGuards,
} from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import {
  adminRoleSchema,
  adminSuspendSchema,
  reportCreateSchema,
  reportResolveSchema,
  reasonSchema,
  type AdminRoleInput,
  type ReasonInput,
  type ReportCreateInput,
  type ReportResolveInput,
} from '@chula/shared-validation';
import { CurrentUser, type AuthenticatedUser } from '../../common/current-user.decorator';
import { Roles } from '../../common/roles.decorator';
import { RolesGuard } from '../../common/roles.guard';
import { ZodValidationPipe } from '../../common/zod-validation.pipe';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';
import { AdminService } from './admin.service';

@ApiTags('admin')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard, RolesGuard)
@Controller('admin')
export class AdminController {
  constructor(private readonly admin: AdminService) {}

  @Get('users')
  @Roles('ADMIN', 'SUPORTE')
  users(
    @CurrentUser() user: AuthenticatedUser,
    @Query('q') q?: string,
    @Query('limit') limit?: string,
  ) {
    return this.admin.searchUsers(user.role, q, Math.min(50, Math.max(1, Number(limit) || 20)));
  }

  @Get('users/:id/operational')
  @Roles('ADMIN', 'SUPORTE')
  operational(@CurrentUser() user: AuthenticatedUser, @Param('id') id: string) {
    return this.admin.operationalUser(user.role, id);
  }

  @Post('users/:id/suspend')
  @Roles('ADMIN')
  suspend(
    @CurrentUser() user: AuthenticatedUser,
    @Param('id') id: string,
    @Body(new ZodValidationPipe(adminSuspendSchema)) body: ReasonInput,
  ) {
    return this.admin.suspend(user.id, id, body.reason);
  }

  @Post('users/:id/reactivate')
  @Roles('ADMIN')
  reactivate(
    @CurrentUser() user: AuthenticatedUser,
    @Param('id') id: string,
    @Body(new ZodValidationPipe(adminSuspendSchema)) body: ReasonInput,
  ) {
    return this.admin.reactivate(user.id, id, body.reason);
  }

  @Patch('users/:id/role')
  @Roles('ADMIN')
  changeRole(
    @CurrentUser() user: AuthenticatedUser,
    @Param('id') id: string,
    @Body(new ZodValidationPipe(adminRoleSchema)) body: AdminRoleInput,
  ) {
    return this.admin.changeRole(user.id, id, body.role);
  }

  @Get('reports')
  @Roles('ADMIN', 'SUPORTE')
  reports(@Query('status') status?: string) {
    return this.admin.listReports(status);
  }

  @Post('reports/:id/resolve')
  @Roles('ADMIN', 'SUPORTE')
  resolveReport(
    @CurrentUser() user: AuthenticatedUser,
    @Param('id') id: string,
    @Body(new ZodValidationPipe(reportResolveSchema)) body: ReportResolveInput,
  ) {
    return this.admin.resolveReport(user.id, id, body);
  }

  @Post('road-events/:id/remove')
  @Roles('ADMIN', 'SUPORTE')
  async removeRoadEvent(
    @CurrentUser() user: AuthenticatedUser,
    @Param('id') id: string,
    @Body(new ZodValidationPipe(reasonSchema)) body: ReasonInput,
  ): Promise<void> {
    await this.admin.removeRoadEvent(user.id, id, body.reason);
  }

  @Get('stats')
  @Roles('ADMIN')
  stats() {
    return this.admin.stats();
  }

  @Get('audit-logs')
  @Roles('ADMIN')
  auditLogs(@Query('limit') limit?: string) {
    return this.admin.listAuditLogs(Math.min(100, Math.max(1, Number(limit) || 50)));
  }
}

@ApiTags('reports')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard)
@Controller('reports')
export class ReportsController {
  constructor(private readonly admin: AdminService) {}

  @Post()
  create(
    @CurrentUser() user: AuthenticatedUser,
    @Body(new ZodValidationPipe(reportCreateSchema)) body: ReportCreateInput,
  ) {
    return this.admin.createReport(user.id, body.targetId, body.reason);
  }
}
