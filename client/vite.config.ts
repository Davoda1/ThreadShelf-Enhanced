import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { resolve } from 'node:path';
import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import { localIconBuild } from './local-icon-catalogue.mjs';

const pkg = JSON.parse(
  readFileSync(fileURLToPath(new URL('../package.json', import.meta.url)), 'utf8'),
) as { version: string };

export default defineConfig(({ command, mode }) => {
  const local = mode === 'local-icons';
  if (local && command !== 'build')
    throw new Error('Use build:local-icons to build the local icon client.');
  const icons = local
    ? localIconBuild(
        resolve(fileURLToPath(new URL('../', import.meta.url))),
        process.env.THREADSHELF_LOCAL_ICON_CATALOGUE,
        pkg.version,
      )
    : undefined;
  return {
    plugins: [react(), ...(icons ? [icons.plugin] : [])],
    define: {
      __APP_VERSION__: JSON.stringify(pkg.version),
    },
    build: {
      outDir: icons?.outDir ?? '../public',
      emptyOutDir: true,
    },
    server: {
      port: 5173,
      proxy: {
        '/api': 'http://localhost:3000',
        '/v1': 'http://localhost:3000',
      },
    },
  };
});
