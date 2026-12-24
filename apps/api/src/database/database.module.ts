import { Global, Module } from '@nestjs/common';
import { PrismaService } from './prisma.service';

// Global, so every feature module can use the database without importing this one.
@Global()
@Module({
  providers: [PrismaService],
  exports: [PrismaService],
})
export class DatabaseModule {}
