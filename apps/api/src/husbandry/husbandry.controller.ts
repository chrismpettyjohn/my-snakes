import {LogService} from './log.service';
import {UserId} from '@ex-operato/api-kit';
import {ZodPipe} from '@ex-operato/api-kit';
import {SnakeService} from './snake.service';
import {LiveService} from '../common/live.service';
import {AccessService} from '../common/access.service';
import {Body, Controller, Delete, Get, Param, ParseUUIDPipe, Post, Put, Query} from '@nestjs/common';
import {CreateLogInput, LogRangeQuery, MoveSnakeInput, ReorderSnakesInput, UpsertSnakeInput} from '@snake/shared';

@Controller()
export class HusbandryController {
  constructor(
    private access: AccessService,
    private snake: SnakeService,
    private log: LogService,
    private live: LiveService,
  ) {}

  @Get('homes/:homeId/snakes')
  async listSnakes(@UserId() u: string, @Param('homeId', ParseUUIDPipe) homeId: string) {
    await this.access.role(u, homeId);
    return this.snake.list(homeId);
  }

  @Post('homes/:homeId/snakes')
  async createSnake(
    @UserId() u: string,
    @Param('homeId', ParseUUIDPipe) homeId: string,
    @Body(new ZodPipe(UpsertSnakeInput)) body: UpsertSnakeInput,
  ) {
    await this.access.role(u, homeId);
    const created = await this.snake.create(homeId, body);
    this.live.homeChanged(homeId);
    return created;
  }

  @Put('homes/:homeId/snakes/order')
  async reorderSnakes(
    @UserId() u: string,
    @Param('homeId', ParseUUIDPipe) homeId: string,
    @Body(new ZodPipe(ReorderSnakesInput)) body: ReorderSnakesInput,
  ) {
    await this.access.role(u, homeId);
    await this.snake.reorder(homeId, body.ids);
    this.live.homeChanged(homeId);
    return {ok: true};
  }

  @Get('snakes/:id')
  getSnake(@UserId() u: string, @Param('id', ParseUUIDPipe) id: string) {
    return this.access.snake(u, id);
  }

  @Put('snakes/:id')
  async updateSnake(@UserId() u: string, @Param('id', ParseUUIDPipe) id: string, @Body(new ZodPipe(UpsertSnakeInput)) body: UpsertSnakeInput) {
    const {homeId} = await this.access.snake(u, id);
    const updated = await this.snake.update(id, body);
    this.live.homeChanged(homeId);
    return updated;
  }

  @Put('snakes/:id/home')
  async moveSnake(@UserId() u: string, @Param('id', ParseUUIDPipe) id: string, @Body(new ZodPipe(MoveSnakeInput)) body: MoveSnakeInput) {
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
  async deleteSnake(@UserId() u: string, @Param('id', ParseUUIDPipe) id: string) {
    const {homeId} = await this.access.snake(u, id);
    await this.snake.remove(id);
    this.live.homeChanged(homeId);
    return {ok: true};
  }

  @Get('homes/:homeId/logs')
  async homeLogs(@UserId() u: string, @Param('homeId', ParseUUIDPipe) homeId: string, @Query(new ZodPipe(LogRangeQuery)) range: LogRangeQuery) {
    await this.access.role(u, homeId);
    return this.log.forHome(homeId, range);
  }

  @Get('snakes/:id/logs')
  async logsFor(@UserId() u: string, @Param('id', ParseUUIDPipe) id: string, @Query(new ZodPipe(LogRangeQuery)) range: LogRangeQuery) {
    await this.access.snake(u, id);
    return this.log.forSnake(id, range);
  }

  @Post('snakes/:id/logs')
  async addLog(@UserId() u: string, @Param('id', ParseUUIDPipe) id: string, @Body(new ZodPipe(CreateLogInput)) body: CreateLogInput) {
    const {homeId} = await this.access.snake(u, id);
    const added = await this.log.add(id, u, body);
    this.live.homeChanged(homeId);
    return added;
  }

  @Delete('snakes/:id/logs/:logId')
  async deleteLog(@UserId() u: string, @Param('id', ParseUUIDPipe) id: string, @Param('logId', ParseUUIDPipe) logId: string) {
    const {homeId} = await this.access.snake(u, id);
    await this.log.remove(id, logId);
    this.live.homeChanged(homeId);
    return {ok: true};
  }
}
