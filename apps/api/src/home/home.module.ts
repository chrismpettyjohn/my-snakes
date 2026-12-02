import {Module} from '@nestjs/common';
import {HomeService} from './home.service';
import {StatusService} from './status.service';
import {ClimateService} from './climate.service';
import {HomeController} from './home.controller';
import {ClimateController} from './climate.controller';

@Module({controllers: [HomeController, ClimateController], providers: [HomeService, StatusService, ClimateService], exports: [HomeService]})
export class HomeModule {}
