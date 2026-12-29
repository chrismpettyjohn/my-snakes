import {LogService} from './log.service';
import {LiveService} from '../common/live.service';
import {SnakeService, toSnake} from './snake.service';
import {AccessService} from '../common/access.service';
import {UserId, ZodBody, ZodQuery} from '@ex-operato/api-kit';
import {Controller, Delete, Get, Param, ParseUUIDPipe, Post, Put} from '@nestjs/common';
import {CreateLogInput, LogRangeQuery, MoveSnakeInput, ReorderSnakesInput, UpsertSnakeInput, type Ok, type Snake, type SnakeLog} from '@snake/shared';

@Controller()
export class HusbandryController {
  constructor(
    private access: AccessService,
    private snake: SnakeService,
    private log: LogService,
    private live: LiveService,
  ) {}

  @Get('homes/:homeId/snakes')
  async listSnakes(@UserId() u: string, @Param('homeId', ParseUUIDPipe) homeId: string): Promise<Snake[]> {
    await this.access.role(u, homeId);
    return this.snake.list(homeId);
  }

  @Post('homes/:homeId/snakes')
  async createSnake(
    @UserId() u: string,
    @Param('homeId', ParseUUIDPipe) homeId: string,
    @ZodBody(UpsertSnakeInput) body: UpsertSnakeInput,
  ): Promise<Snake> {
    await this.access.role(u, homeId);
    const created = await this.snake.create(homeId, body);
    this.live.homeChanged(homeId);
    return created;
  }

  @Put('homes/:homeId/snakes/order')
  async reorderSnakes(
    @UserId() u: string,
    @Param('homeId', ParseUUIDPipe) homeId: string,
    @ZodBody(ReorderSnakesInput) body: ReorderSnakesInput,
  ): Promise<Ok> {
    await this.access.role(u, homeId);
    await this.snake.reorder(homeId, body.ids);
    this.live.homeChanged(homeId);
    return {ok: true};
  }

  @Get('snakes/:id')
  async getSnake(@UserId() u: string, @Param('id', ParseUUIDPipe) id: string): Promise<Snake> {
    return toSnake(await this.access.snake(u, id));
  }

  @Put('snakes/:id')
  async updateSnake(@UserId() u: string, @Param('id', ParseUUIDPipe) id: string, @ZodBody(UpsertSnakeInput) body: UpsertSnakeInput): Promise<Snake> {
    const {homeId} = await this.access.snake(u, id);
    const updated = await this.snake.update(id, body);
    this.live.homeChanged(homeId);
    return updated;
  }

  @Put('snakes/:id/home')
  async moveSnake(@UserId() u: string, @Param('id', ParseUUIDPipe) id: string, @ZodBody(MoveSnakeInput) body: MoveSnakeInput): Promise<Ok> {
    const snake = await this.access.snake(u, id);
    await this.access.role(u, body.homeId);
    if (snake.homeId !== body.homeId) {
      await this.snake.move(id, body.homeId);
      this.live.homeChanged(snake.homeId);
      this.live.homeChanged(body.homeId);
    }
    return {ok: true};
  }

  @Delete('snakes/:id')
  async deleteSnake(@UserId() u: string, @Param('id', ParseUUIDPipe) id: string): Promise<Ok> {
    const {homeId} = await this.access.snake(u, id);
    await this.snake.remove(id);
    this.live.homeChanged(homeId);
    return {ok: true};
  }

  @Get('homes/:homeId/logs')
  async homeLogs(
    @UserId() u: string,
    @Param('homeId', ParseUUIDPipe) homeId: string,
    @ZodQuery(LogRangeQuery) range: LogRangeQuery,
  ): Promise<SnakeLog[]> {
    await this.access.role(u, homeId);
    return this.log.forHome(homeId, range);
  }

  @Get('snakes/:id/logs')
  async logsFor(@UserId() u: string, @Param('id', ParseUUIDPipe) id: string, @ZodQuery(LogRangeQuery) range: LogRangeQuery): Promise<SnakeLog[]> {
    await this.access.snake(u, id);
    return this.log.forSnake(id, range);
  }

  @Post('snakes/:id/logs')
  async addLog(@UserId() u: string, @Param('id', ParseUUIDPipe) id: string, @ZodBody(CreateLogInput) body: CreateLogInput): Promise<SnakeLog> {
    const {homeId} = await this.access.snake(u, id);
    const added = await this.log.add(id, u, body);
    this.live.homeChanged(homeId);
    return added;
  }

  @Delete('snakes/:id/logs/:logId')
  async deleteLog(@UserId() u: string, @Param('id', ParseUUIDPipe) id: string, @Param('logId', ParseUUIDPipe) logId: string): Promise<Ok> {
    const {homeId} = await this.access.snake(u, id);
    await this.log.remove(id, logId);
    this.live.homeChanged(homeId);
    return {ok: true};
  }
}
