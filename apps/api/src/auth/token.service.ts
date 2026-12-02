import {JWT_SECRET} from '../config';
import {SignJWT, jwtVerify} from 'jose';
import {Injectable} from '@nestjs/common';

const ALG = 'HS256';
const TTL = '30d';

@Injectable()
export class TokenService {
  private readonly secret = new TextEncoder().encode(JWT_SECRET);

  issue(userId: string): Promise<string> {
    return new SignJWT({}).setProtectedHeader({alg: ALG}).setSubject(userId).setIssuedAt().setExpirationTime(TTL).sign(this.secret);
  }

  async verify(token: string): Promise<string> {
    const {payload} = await jwtVerify(token, this.secret, {algorithms: [ALG], requiredClaims: ['sub', 'iat', 'exp']});
    return payload.sub!;
  }
}
