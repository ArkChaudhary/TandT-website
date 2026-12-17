import { defineConfig } from 'vite';

export default defineConfig({
  plugins: [{
    name: 'reload-config',
    handleHotUpdate({ file, server }) {
      if (file.includes('/public/config/') && file.endsWith('.json'))
        server.ws.send({ type: 'full-reload' });
    },
  }],
});
