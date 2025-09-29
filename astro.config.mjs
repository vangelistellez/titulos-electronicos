import { defineConfig } from 'astro/config';
import node from '@astrojs/node';
import tailwind from "@astrojs/tailwind";
import react from "@astrojs/react";

// https://astro.build/config
const disableHmr = process.env.NO_HMR === '1';
const devHost = process.env.DEV_HOST || undefined; // e.g. '0.0.0.0' to bind to LAN
const devPort = process.env.DEV_PORT ? Number(process.env.DEV_PORT) : undefined; // e.g. 4321
const hmrHost = process.env.HMR_HOST || undefined; // set to your LAN IP for mobile testing
const hmrPort = process.env.HMR_PORT ? Number(process.env.HMR_PORT) : (devPort || undefined);
const hmrProtocol = process.env.HMR_PROTOCOL || undefined; // 'ws' or 'wss'
export default defineConfig({
  // Server output needed for Supabase auth/session work
  output: 'server',
  adapter: node({ mode: 'standalone' }),
  integrations: [
    tailwind(),
    react(),
  ],
  // Allow disabling and configuring Vite HMR/host for LAN/mobile testing
  vite: {
    server: {
      host: devHost,
      port: devPort,
      hmr: disableHmr
        ? false
        : {
            host: hmrHost,
            clientPort: hmrPort,
            protocol: hmrProtocol,
          },
    },
  },
});
