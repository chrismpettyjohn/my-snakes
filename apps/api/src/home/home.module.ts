import {Module} from '@nestjs/common';
import {HomeService} from './home.service';
import {CareService} from './care.service';
import {AlertService} from './alert.service';
import {StatusService} from './status.service';
import {ClimateService} from './climate.service';
import {HomeController} from './home.controller';
import {ClimateController} from './climate.controller';

@Module({
  controllers: [HomeController, ClimateController],
  providers: [HomeService, StatusService, AlertService, CareService, ClimateService],
  exports: [HomeService],
})
export class HomeModule {}
