import { defineConfig } from 'vite';

// base './' makes the build work from any sub-path, e.g.
// https://<user>.github.io/querypulse-app/
export default defineConfig({
  base: './',
  server: { port: 5173, strictPort: true },
});
