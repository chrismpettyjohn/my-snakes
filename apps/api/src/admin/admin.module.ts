import {Module} from '@nestjs/common';
import {AdminGuard} from './admin.guard';
import {authModule} from '../auth.module';
import {HomeModule} from '../home/home.module';
import {AdminController} from './admin.controller';
import {AdminUserService} from './admin-user.service';
import {AdminListService} from './admin-list.service';
import {LoginAsController} from './login-as.controller';

@Module({
  imports: [authModule, HomeModule],
  controllers: [AdminController, LoginAsController],
  providers: [AdminGuard, AdminListService, AdminUserService],
})
export class AdminModule {}
