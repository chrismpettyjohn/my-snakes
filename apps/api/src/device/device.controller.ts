import {DeviceService} from './device.service';
import {LiveService} from '../common/live.service';
import {UserId, ZodBody} from '@ex-operato/api-kit';
import {AccessService} from '../common/access.service';
import {AssignSensorInput, type DeviceList, type Ok} from '@snake/shared';
import {Controller, Delete, Get, Param, ParseUUIDPipe, Put} from '@nestjs/common';

@Controller()
export class DeviceController {
  constructor(
    private access: AccessService,
    private device: DeviceService,
    private live: LiveService,
  ) {}

  @Get('homes/:homeId/devices')
  async list(@UserId() u: string, @Param('homeId', ParseUUIDPipe) homeId: string): Promise<DeviceList> {
    await this.access.role(u, homeId);
    return this.device.list(await this.access.homeOwner(homeId), u);
  }

  @Delete('devices/:id')
  async remove(@UserId() u: string, @Param('id', ParseUUIDPipe) id: string): Promise<Ok> {
    const device = await this.access.ownedDevice(u, id);
    await this.live.deviceEdited(device, () => this.device.remove(id));
    return {ok: true};
  }

  @Put('sensor-assignments')
  async assign(@UserId() u: string, @ZodBody(AssignSensorInput) body: AssignSensorInput): Promise<Ok> {
    const device = await this.access.device(u, body.deviceId);
    await this.live.deviceEdited(device, () => this.device.assign(device, body, u));
    return {ok: true};
  }
}
