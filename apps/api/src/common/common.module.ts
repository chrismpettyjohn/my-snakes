import {LiveService} from './live.service';
import {Global, Module} from '@nestjs/common';
import {AccessService} from './access.service';

@Global()
@Module({providers: [AccessService, LiveService], exports: [AccessService, LiveService]})
export class CommonModule {}
