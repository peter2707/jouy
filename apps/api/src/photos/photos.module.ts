import { Module } from '@nestjs/common';
import { AuthModule } from '../auth/auth.module';
import { PhotosController } from './photos.controller';
import { PhotosService } from './photos.service';
import { StorageModule } from './storage.module';

@Module({
  imports: [AuthModule, StorageModule],
  controllers: [PhotosController],
  providers: [PhotosService],
  exports: [PhotosService, StorageModule],
})
export class PhotosModule {}
