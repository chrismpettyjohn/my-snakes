import {JobService} from './job.service';
import {Global, Module} from '@nestjs/common';

@Global()
@Module({providers: [JobService], exports: [JobService]})
export class JobModule {}
