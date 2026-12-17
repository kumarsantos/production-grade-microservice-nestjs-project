import { existsSync } from 'fs';
import { dirname, join } from 'path';
import { config } from 'dotenv';

let dir = process.cwd();
for (;;) {
  const envPath = join(dir, '.env');
  if (existsSync(envPath)) {
    config({ path: envPath });
    break;
  }
  const parent = dirname(dir);
  if (parent === dir) {
    break;
  }
  dir = parent;
}
