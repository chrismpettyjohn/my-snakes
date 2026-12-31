import {defineConfig} from 'vite';
import {fileURLToPath} from 'node:url';
import react from '@vitejs/plugin-react';
import {appVersion, kitServiceWorker} from '@ex-operato/api-kit/vite';

export default defineConfig({
  plugins: [react(), kitServiceWorker()],
  envPrefix: ['VITE_', 'DISABLE_SIGNUP'],
  define: {
    'import.meta.env.VITE_APP_VERSION': JSON.stringify(appVersion(fileURLToPath(new URL('../..', import.meta.url)), process.env.APP_VERSION) ?? ''),
  },
  server: {host: 'localhost', port: 5173, strictPort: true},
});
