import { createCipheriv, createDecipheriv, randomBytes } from 'node:crypto';
import { mkdir, readFile, writeFile, stat } from 'node:fs/promises';
import { resolve } from 'node:path';
import { execFile } from 'node:child_process';
import { promisify } from 'node:util';

const run = promisify(execFile);
const algorithm = 'aes-256-gcm';

export class RouterSecrets {
  constructor(
    readonly directory: string,
    private readonly environmentKey?: string,
  ) {}

  private async master(create: boolean) {
    if (this.environmentKey) {
      const master = Buffer.from(this.environmentKey, 'base64');
      if (master.length !== 32 || master.toString('base64') !== this.environmentKey)
        throw new Error('JEROUTER_SECRET_STORAGE');
      return master;
    }
    const directory = resolve(this.directory, 'ai-secret-private');
    const path = resolve(directory, 'jerouter-encryption.key');
    if (create) {
      await mkdir(directory, { recursive: true, mode: 0o700 });
      if (process.platform === 'win32') {
        const { stdout } = await run('whoami.exe', ['/user', '/fo', 'csv', '/nh'], {
          windowsHide: true,
        });
        const sid = stdout.match(/S-1-[\d-]+/)?.[0];
        if (!sid) throw new Error('JEROUTER_SECRET_STORAGE');
        await run(
          'icacls.exe',
          [directory, '/inheritance:r', '/grant:r', '*' + sid + ':(OI)(CI)F'],
          {
            windowsHide: true,
          },
        );
      } else if ((await stat(directory)).mode & 0o077) throw new Error('JEROUTER_SECRET_STORAGE');
      try {
        await writeFile(path, randomBytes(32), { flag: 'wx', mode: 0o600 });
      } catch (error) {
        if ((error as NodeJS.ErrnoException).code !== 'EEXIST') throw error;
      }
    }
    if (process.platform !== 'win32' && (await stat(path)).mode & 0o077)
      throw new Error('JEROUTER_SECRET_STORAGE');
    const key = await readFile(path);
    if (key.length !== 32) throw new Error('JEROUTER_SECRET_STORAGE');
    return key;
  }

  async encrypt(key: string, version: string) {
    try {
      const nonce = randomBytes(12);
      const cipher = createCipheriv(algorithm, await this.master(true), nonce);
      cipher.setAAD(Buffer.from('tripplanner-v2:jerouter:' + version));
      const content = Buffer.concat([cipher.update(key, 'utf8'), cipher.final()]);
      return Buffer.concat([nonce, cipher.getAuthTag(), content]).toString('base64');
    } catch {
      throw new Error('JEROUTER_SECRET_STORAGE');
    }
  }

  async decrypt(value: string, version: string) {
    try {
      const raw = Buffer.from(value, 'base64');
      const decipher = createDecipheriv(algorithm, await this.master(false), raw.subarray(0, 12));
      decipher.setAAD(Buffer.from('tripplanner-v2:jerouter:' + version));
      decipher.setAuthTag(raw.subarray(12, 28));
      return Buffer.concat([decipher.update(raw.subarray(28)), decipher.final()]).toString('utf8');
    } catch {
      throw new Error('JEROUTER_SECRET_STORAGE');
    }
  }
}
