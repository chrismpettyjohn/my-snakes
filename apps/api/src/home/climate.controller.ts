import {ClimateService} from './climate.service';
import {UserId, ZodQuery} from '@ex-operato/api-kit';
import {AccessService} from '../common/access.service';
import {ClimateQuery, type SnakeClimate} from '@snake/shared';
import {Controller, Get, Param, ParseUUIDPipe} from '@nestjs/common';

@Controller()
export class ClimateController {
  constructor(
    private access: AccessService,
    private climate: ClimateService,
  ) {}

  @Get('snakes/:id/climate')
  async forSnake(@UserId() u: string, @Param('id', ParseUUIDPipe) id: string, @ZodQuery(ClimateQuery) q: ClimateQuery): Promise<SnakeClimate> {
    await this.access.snake(u, id);
    return this.climate.forSnake(id, q.range);
  }
}
