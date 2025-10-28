// vite.config.js

import { defineConfig } from 'vite';

export default defineConfig({
  // Força o Vite a usar caminhos relativos para os assets (CSS, JS, imagens).
  // Isso é essencial para que o Electron encontre os arquivos após a build.
  base: './', 
});