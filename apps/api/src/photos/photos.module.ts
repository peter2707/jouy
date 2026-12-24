import { Module } from '@nestjs/common';
import { AuthModule } from '../auth/auth.module';
import { PhotoStorage } from './photo-storage.service';
import { PhotosController } from './photos.controller';
import { PhotosService } from './photos.service';

@Module({
  imports: [AuthModule],
  controllers: [PhotosController],
  providers: [PhotosService, PhotoStorage],
  exports: [PhotosService],
})
export class PhotosModule {}
