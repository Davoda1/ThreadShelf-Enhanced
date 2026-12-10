import './env.js';
import express from 'express';
import { join } from 'path';
import apiRouter from './routes/index.js';
import { requireLocalOrigin } from './routes/local-origin.js';
import { createLocalApiRouter } from './routes/local-api.js';
import { startLocalApiNetworkListener, stopLocalApiNetworkListener } from './local-api-network.js';
import { clientAssetPath, dataDir, packagePath } from './paths.js';
import { startIndexRecovery } from './store.js';
import { withServerInstance } from './indexing-coordinator.js';
import { startImportJobs } from './import-jobs.js';
import { startMemoryWatcher } from './memory-governor.js';
import { disposeTts } from './tts/service.js';
import {
  manageLlamaShutdownExternally,
  stopManagedLlamaServer,
} from './generation/llama-process.js';

manageLlamaShutdownExternally();

const app = express();
// Mounted ahead of the app-wide body parser: inference requests carry whole
// conversations (and base64 images), so /v1 parses JSON with its own limit.
app.use('/v1', createLocalApiRouter('local'));
// A 512 KiB UTF-8 note can exceed 3 MiB once JSON control characters are escaped.
// Scope this allowance to notes; the core 512 KiB API and 32 MiB /v1 limits stay intact.
app.use('/api/obsidian', express.json({ limit: '4mb' }));
app.use(express.json({ limit: '512kb' }));

// Package assets resolve against the installed module, never process.cwd():
// `npx threadshelf` runs from whatever directory the user happens to be in.
const PUBLIC = clientAssetPath();
app.use(express.static(PUBLIC));
// Serve the browser-console export scripts so the UI can offer a "copy script"
// button (e.g. the OpenRouter exporter). Read-only static files.
app.use('/scripts', express.static(packagePath('scripts')));

app.use('/api', requireLocalOrigin);

app.use(apiRouter);

app.use('/api', (_req, res) => {
  res.status(404).json({ error: 'Not found' });
});

app.get(/.*/, (_req, res, next) => {
  res.sendFile(join(PUBLIC, 'index.html'), { dotfiles: 'allow' }, (err) => {
    if (err) next(err);
  });
});

app.use((err: Error, _req: express.Request, res: express.Response, _next: express.NextFunction) => {
  console.error('Express error', err);
  if (err.name === 'MulterError') {
    return res.status(400).json({ error: err.message });
  }
  const status = (err as Error & { status?: number }).status ?? 500;
  res
    .status(status)
    .json({ error: err?.message || 'Server error', code: (err as Error & { code?: string }).code });
});

const portArg = process.argv[2];
const PORT = Number(portArg ?? process.env.PORT) || 3000;
const HOST = process.env.HOST || '127.0.0.1';

try {
  await withServerInstance(
    () =>
      new Promise<void>((resolveServer, rejectServer) => {
        let shuttingDown = false;
        let stopRecovery = () => {};
        let stopJobs = async () => {};
        let stopMemory = () => {};
        const server = app.listen(PORT, HOST, () => {
          if (shuttingDown) {
            server.close();
            return;
          }
          stopMemory = startMemoryWatcher();
          stopJobs = startImportJobs();
          stopRecovery = startIndexRecovery();
          void startLocalApiNetworkListener(PORT);
          console.log(`Server listening on ${HOST}:${PORT}`);
          console.log('Data directory:', dataDir());
        });
        server.once('error', rejectServer);
        const shutdown = async () => {
          if (shuttingDown) return;
          shuttingDown = true;
          stopRecovery();
          stopMemory();
          // Stop accepting observers first; accepted jobs keep durable checkpoints.
          server.close();
          server.closeAllConnections();
          try {
            await Promise.all([
              stopJobs(),
              stopLocalApiNetworkListener(),
              stopManagedLlamaServer(),
              disposeTts(),
            ]);
            resolveServer();
          } catch (error) {
            rejectServer(error);
          } finally {
            process.off('SIGINT', shutdown);
            process.off('SIGTERM', shutdown);
          }
        };
        process.on('SIGINT', shutdown);
        process.on('SIGTERM', shutdown);
      }),
  );
} catch (error) {
  console.error(error instanceof Error ? error.message : error);
  process.exitCode = 1;
}
