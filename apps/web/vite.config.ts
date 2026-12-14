import {defineConfig} from 'vite';
import solid from 'vite-plugin-solid';
import {fileURLToPath} from 'node:url';
import {appVersion} from '../../scripts/app-version.ts';

export default defineConfig({
  plugins: [solid()],
  define: {
    'import.meta.env.VITE_APP_VERSION': JSON.stringify(appVersion(fileURLToPath(new URL('../..', import.meta.url)), process.env.APP_VERSION) ?? ''),
  },
  server: {host: 'localhost', port: 5173, strictPort: true},
});
