import { Controller, Get } from '@nestjs/common';
import type { Category } from '@jouy/shared';
import { PrismaService } from '../database/prisma.service';

// Public: the same list for everyone, and nothing in it is private.
@Controller('categories')
export class CategoriesController {
  constructor(private readonly prisma: PrismaService) {}

  @Get()
  list(): Promise<Category[]> {
    return this.prisma.category.findMany({ orderBy: { nameEn: 'asc' } });
  }
}
