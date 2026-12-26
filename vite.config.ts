import { createHash } from 'node:crypto';
import { readdirSync, readFileSync } from 'node:fs';
import { defineConfig } from 'vitest/config';
import { devLobby } from './server/dev';

/** dấu của luật trận đấu: hai người chơi bản khác nhau thì không ghép với nhau, vì sẽ ra hai trận khác nhau */
const rules = createHash('sha1');
for (const dir of ['src/sim', 'src/net']) for (const f of readdirSync(new URL(dir, import.meta.url)).sort()) if (f !== 'ai.ts') rules.update(readFileSync(new URL(`${dir}/${f}`, import.meta.url)));

export default defineConfig({
  base: './', build: { target: 'es2022', chunkSizeWarningLimit: 900 }, plugins: [devLobby()],
  define: { __RULES__: JSON.stringify(rules.digest('hex').slice(0, 12)) },
  test: { setupFiles: ['tests/setup.ts'], testTimeout: 60000 }, // rộng tay cho máy chậm của GitHub Actions
});
