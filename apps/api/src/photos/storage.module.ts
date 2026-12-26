import { Module } from '@nestjs/common';
import { PhotoStorage } from './photo-storage.service';

/** On its own, because both tasks and people have photos. */
@Module({ providers: [PhotoStorage], exports: [PhotoStorage] })
export class StorageModule {}
