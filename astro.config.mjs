// @ts-check
import { defineConfig } from 'astro/config';
import tailwindcss from '@tailwindcss/vite';

// SITE se define en el workflow de despliegue (https://<usuario>.github.io).
const site = process.env.SITE ?? 'http://localhost:4321';

export default defineConfig({
  site,
  // Raíz del dominio (https://deporte-comunitario-el-penol.github.io/); configurable con BASE_PATH.
  base: process.env.BASE_PATH ?? '/',
  output: 'static',
  trailingSlash: 'always',
  vite: {
    plugins: [tailwindcss()],
  },
});
