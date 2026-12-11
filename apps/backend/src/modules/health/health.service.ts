import { Injectable } from '@nestjs/common';
import type { HealthResponse } from '@chula/shared-types';
import { PrismaService } from '../../database/prisma.service';

@Injectable()
export class HealthService {
  constructor(private readonly prisma: PrismaService) {}

  async check(): Promise<HealthResponse> {
    const database = (await this.prisma.isDatabaseUp()) ? 'up' : 'down';
    return {
      status: database === 'up' ? 'ok' : 'degraded',
      version: process.env.npm_package_version ?? '0.1.0',
      timestamp: new Date().toISOString(),
      checks: { database },
    };
  }
}
