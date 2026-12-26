import { Module } from '@nestjs/common';
import { AuthModule } from '../auth/auth.module';
import { StorageModule } from '../photos/storage.module';
import { AccountController } from './account.controller';
import { AccountService } from './account.service';
import { DeleteAccountService } from './delete-account.service';

@Module({
  imports: [AuthModule, StorageModule],
  controllers: [AccountController],
  providers: [AccountService, DeleteAccountService],
})
export class AccountModule {}
