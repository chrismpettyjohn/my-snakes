import {UserId} from '@ex-operato/api-kit';
import {HerpstatService} from './herpstat.service';
import {AccessService} from '../common/access.service';
import {Controller, Get, Param, ParseUUIDPipe} from '@nestjs/common';

@Controller()
export class HerpstatController {
  constructor(
    private access: AccessService,
    private herpstat: HerpstatService,
  ) {}

  @Get('devices/:id/raw-uploads')
  async rawUploads(@UserId() u: string, @Param('id', ParseUUIDPipe) id: string) {
    await this.access.ownedDevice(u, id);
    return this.herpstat.rawUploads(id);
  }
}
