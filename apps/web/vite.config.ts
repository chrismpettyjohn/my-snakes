import {defineConfig} from 'vite';
import {fileURLToPath} from 'node:url';
import react from '@vitejs/plugin-react';
import {appVersion} from '../../scripts/app-version.ts';

export default defineConfig({
  plugins: [react()],
  define: {
    'import.meta.env.VITE_APP_VERSION': JSON.stringify(appVersion(fileURLToPath(new URL('../..', import.meta.url)), process.env.APP_VERSION) ?? ''),
  },
  server: {host: 'localhost', port: 5173, strictPort: true},
});
