import {UserId} from '@ex-operato/api-kit';
import {ZodPipe} from '@ex-operato/api-kit';
import {DeviceService} from './device.service';
import {AssignSensorInput} from '@snake/shared';
import {AccessService} from '../common/access.service';
import {ReadingService} from '../reading/reading.service';
import {Body, Controller, Delete, Get, Param, ParseUUIDPipe, Put, Query} from '@nestjs/common';

@Controller()
export class DeviceController {
  constructor(
    private access: AccessService,
    private device: DeviceService,
    private reading: ReadingService,
  ) {}

  @Get('homes/:homeId/devices')
  async list(@UserId() u: string, @Param('homeId', ParseUUIDPipe) homeId: string) {
    await this.access.role(u, homeId);
    return this.device.list(await this.access.homeOwner(homeId), u);
  }

  @Delete('devices/:id')
  async remove(@UserId() u: string, @Param('id', ParseUUIDPipe) id: string) {
    await this.access.ownedDevice(u, id);
    await this.device.remove(id);
    return {ok: true};
  }

  @Put('sensor-assignments')
  async assign(@UserId() u: string, @Body(new ZodPipe(AssignSensorInput)) body: AssignSensorInput) {
    await this.device.assign(await this.access.device(u, body.deviceId), body, u);
    return {ok: true};
  }

  @Get('devices/:id/readings')
  async history(@UserId() u: string, @Param('id', ParseUUIDPipe) id: string, @Query('hours') hours = '24') {
    await this.access.device(u, id);
    return this.reading.history(id, Number(hours));
  }
}
