import { Module } from '@nestjs/common';
import { AuthModule } from '../auth/auth.module';
import { PhotosModule } from '../photos/photos.module';
import { CategoriesController } from './categories.controller';
import { MyTasksController, TasksController } from './tasks.controller';
import { TasksService } from './tasks.service';

@Module({
  imports: [AuthModule, PhotosModule],
  controllers: [TasksController, MyTasksController, CategoriesController],
  providers: [TasksService],
})
export class TasksModule {}
