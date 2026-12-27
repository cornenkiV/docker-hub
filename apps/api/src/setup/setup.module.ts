import { Module } from '@nestjs/common';
import { PasswordModule } from '../common/password/password.module.js';
import { SuperadminSetupService } from './superadmin-setup.service.js';

@Module({
  imports: [PasswordModule],
  providers: [SuperadminSetupService],
})
export class SetupModule {}
