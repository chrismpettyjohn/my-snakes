import {createSecretBox} from '@ex-operato/api-kit';

export const encryptSecret = (plain: string, passwordHash: string) => createSecretBox(passwordHash).encryptSecret(plain);
export const decryptSecret = (blob: string, passwordHash: string) => createSecretBox(passwordHash).decryptSecret(blob);
