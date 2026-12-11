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
  UseGuards,
} from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import type { ExpenseListResponse } from '@chula/shared-types';
import {
  expenseListQuerySchema,
  expenseSchema,
  expenseUpdateSchema,
  listQuerySchema,
  maintenanceSchema,
  maintenanceUpdateSchema,
  documentSchema,
  documentUpdateSchema,
  type DocumentInput,
  type DocumentUpdateInput,
  type ExpenseInput,
  type ExpenseListQuery,
  type ExpenseUpdateInput,
  type ListQuery,
  type MaintenanceInput,
  type MaintenanceUpdateInput,
} from '@chula/shared-validation';
import { CurrentUser, type AuthenticatedUser } from '../../common/current-user.decorator';
import { ZodValidationPipe } from '../../common/zod-validation.pipe';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';
import { DocumentsService } from './documents.service';
import { ExpensesService } from './expenses.service';
import { MaintenanceService } from './maintenance.service';

@ApiTags('garage')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard)
@Controller()
export class GarageController {
  constructor(
    private readonly expenses: ExpensesService,
    private readonly maintenance: MaintenanceService,
    private readonly documents: DocumentsService,
  ) {}

  @Get('vehicles/:vehicleId/expenses')
  listExpenses(
    @CurrentUser() user: AuthenticatedUser,
    @Param('vehicleId') vehicleId: string,
    @Query(new ZodValidationPipe(expenseListQuerySchema)) query: ExpenseListQuery,
  ): Promise<ExpenseListResponse> {
    return this.expenses.list(user.id, vehicleId, query);
  }

  @Post('vehicles/:vehicleId/expenses')
  createExpense(
    @CurrentUser() user: AuthenticatedUser,
    @Param('vehicleId') vehicleId: string,
    @Body(new ZodValidationPipe(expenseSchema)) body: ExpenseInput,
  ) {
    return this.expenses.create(user.id, vehicleId, body);
  }

  @Patch('expenses/:id')
  updateExpense(
    @CurrentUser() user: AuthenticatedUser,
    @Param('id') id: string,
    @Body(new ZodValidationPipe(expenseUpdateSchema)) body: ExpenseUpdateInput,
  ) {
    return this.expenses.update(user.id, id, body);
  }

  @Delete('expenses/:id')
  @HttpCode(HttpStatus.NO_CONTENT)
  async removeExpense(@CurrentUser() user: AuthenticatedUser, @Param('id') id: string) {
    await this.expenses.remove(user.id, id);
  }

  @Get('vehicles/:vehicleId/maintenance')
  listMaintenance(
    @CurrentUser() user: AuthenticatedUser,
    @Param('vehicleId') vehicleId: string,
    @Query(new ZodValidationPipe(listQuerySchema)) query: ListQuery,
  ) {
    return this.maintenance.list(user.id, vehicleId, query.limit);
  }

  @Post('vehicles/:vehicleId/maintenance')
  createMaintenance(
    @CurrentUser() user: AuthenticatedUser,
    @Param('vehicleId') vehicleId: string,
    @Body(new ZodValidationPipe(maintenanceSchema)) body: MaintenanceInput,
  ) {
    return this.maintenance.create(user.id, vehicleId, body);
  }

  @Patch('maintenance/:id')
  updateMaintenance(
    @CurrentUser() user: AuthenticatedUser,
    @Param('id') id: string,
    @Body(new ZodValidationPipe(maintenanceUpdateSchema)) body: MaintenanceUpdateInput,
  ) {
    return this.maintenance.update(user.id, id, body);
  }

  @Delete('maintenance/:id')
  @HttpCode(HttpStatus.NO_CONTENT)
  async removeMaintenance(@CurrentUser() user: AuthenticatedUser, @Param('id') id: string) {
    await this.maintenance.remove(user.id, id);
  }

  @Get('vehicles/:vehicleId/documents')
  listDocuments(@CurrentUser() user: AuthenticatedUser, @Param('vehicleId') vehicleId: string) {
    return this.documents.list(user.id, vehicleId);
  }

  @Post('vehicles/:vehicleId/documents')
  createDocument(
    @CurrentUser() user: AuthenticatedUser,
    @Param('vehicleId') vehicleId: string,
    @Body(new ZodValidationPipe(documentSchema)) body: DocumentInput,
  ) {
    return this.documents.create(user.id, vehicleId, body);
  }

  @Patch('documents/:id')
  updateDocument(
    @CurrentUser() user: AuthenticatedUser,
    @Param('id') id: string,
    @Body(new ZodValidationPipe(documentUpdateSchema)) body: DocumentUpdateInput,
  ) {
    return this.documents.update(user.id, id, body);
  }

  @Delete('documents/:id')
  @HttpCode(HttpStatus.NO_CONTENT)
  async removeDocument(@CurrentUser() user: AuthenticatedUser, @Param('id') id: string) {
    await this.documents.remove(user.id, id);
  }
}
