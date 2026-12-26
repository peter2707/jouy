import { Module } from '@nestjs/common';
import { StorageModule } from '../photos/storage.module';
import { PeopleService } from './people.service';

@Module({ imports: [StorageModule], providers: [PeopleService], exports: [PeopleService] })
export class PeopleModule {}
