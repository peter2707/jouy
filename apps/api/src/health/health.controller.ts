import { Controller, Get } from '@nestjs/common';

// Used by the Azure availability test and the container health probe.
@Controller('health')
export class HealthController {
  @Get()
  check() {
    // TODO(feature): once Prisma is added, also check the database with `SELECT 1`.
    return { status: 'ok' };
  }
}
