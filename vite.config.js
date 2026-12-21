import { defineConfig } from 'vite';

export default defineConfig({
  plugins: [{
    name: 'reload-config',
    configureServer(server) {
      server.watcher.add('public/config');
      server.watcher.on('change', (file) => {
        const normalized = file.replace(/\\/g, '/');
        if (normalized.includes('/public/config/') && normalized.endsWith('.json'))
          server.ws.send({ type: 'full-reload' });
      });
      server.watcher.on('add', (file) => {
        const normalized = file.replace(/\\/g, '/');
        if (normalized.includes('/public/config/') && normalized.endsWith('.json'))
          server.ws.send({ type: 'full-reload' });
      });
      server.watcher.on('unlink', (file) => {
        const normalized = file.replace(/\\/g, '/');
        if (normalized.includes('/public/config/') && normalized.endsWith('.json'))
          server.ws.send({ type: 'full-reload' });
      });
    },
  }],
  build: {
    chunkSizeWarningLimit: 600,
    rolldownOptions: {
      output: {
        codeSplitting: {
          groups: [
            { name: 'three', test: /node_modules[\\/]three/ },
          ],
        },
      },
    },
  },
});
