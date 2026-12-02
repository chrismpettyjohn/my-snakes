import {ZodPipe} from '../common/zod.pipe';
import {ClimateQuery} from '@snake/shared';
import {UserId} from '../auth/auth.decorators';
import {ClimateService} from './climate.service';
import {AccessService} from '../common/access.service';
import {Controller, Get, Param, Query} from '@nestjs/common';

@Controller()
export class ClimateController {
  constructor(
    private access: AccessService,
    private climate: ClimateService,
  ) {}

  @Get('snakes/:id/climate')
  async forSnake(@UserId() u: string, @Param('id') id: string, @Query(new ZodPipe(ClimateQuery)) q: ClimateQuery) {
    await this.access.snake(u, id);
    return this.climate.forSnake(id, q.range);
  }
}
