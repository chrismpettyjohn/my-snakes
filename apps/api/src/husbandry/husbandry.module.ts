import {Module} from '@nestjs/common';
import {LogService} from './log.service';
import {SnakeService} from './snake.service';
import {AttemptService} from './attempt.service';
import {HusbandryController} from './husbandry.controller';

@Module({controllers: [HusbandryController], providers: [SnakeService, LogService, AttemptService]})
export class HusbandryModule {}
