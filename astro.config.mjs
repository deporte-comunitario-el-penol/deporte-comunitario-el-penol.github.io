// @ts-check
import { defineConfig } from 'astro/config';
import tailwindcss from '@tailwindcss/vite';

// SITE se define en el workflow de despliegue (https://<usuario>.github.io).
const site = process.env.SITE ?? 'http://localhost:4321';

export default defineConfig({
  site,
  base: '/inderpe-tournaments/',
  output: 'static',
  trailingSlash: 'always',
  vite: {
    plugins: [tailwindcss()],
  },
});
