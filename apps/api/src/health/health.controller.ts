import { Controller, Get } from '@nestjs/common';
import type { HealthResponse } from '@docker-hub/contracts';
import { AppConfigService } from '../config/app-config.service.js';

@Controller('health')
export class HealthController {
  constructor(private readonly config: AppConfigService) {}

  @Get()
  check(): HealthResponse {
    return {
      status: 'ok',
      version: this.config.appVersion,
      uptime: Math.floor(process.uptime()),
      timestamp: new Date().toISOString(),
    };
  }
}
