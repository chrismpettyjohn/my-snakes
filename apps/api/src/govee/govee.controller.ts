import {GoveeService} from './govee.service';
import {errorMessage, UserId, ZodBody} from '@ex-operato/api-kit';
import {SetGoveeKeyInput, type GoveeImport, type Ok} from '@snake/shared';
import {BadRequestException, Controller, Delete, HttpCode, Post, Put} from '@nestjs/common';

@Controller('govee')
export class GoveeController {
  constructor(private govee: GoveeService) {}

  @Put()
  async setKey(@UserId() u: string, @ZodBody(SetGoveeKeyInput) body: SetGoveeKeyInput): Promise<GoveeImport> {
    try {
      return await this.govee.setKey(u, body.apiKey, body.email);
    } catch (e) {
      throw new BadRequestException(errorMessage(e));
    }
  }

  @Delete()
  async clearKey(@UserId() u: string): Promise<Ok> {
    await this.govee.clearKey(u);
    return {ok: true};
  }

  @Post('refresh')
  @HttpCode(200)
  async refresh(@UserId() u: string): Promise<Ok> {
    await this.govee.pollUser(u, {fresh: true});
    return {ok: true};
  }
}
