import react from '@vitejs/plugin-react';
import type { Plugin } from 'vite';
import { defineConfig } from 'vitest/config';

/**
 * 交付包是双击打开的（file://）。浏览器在这种方式下会拦掉 ES 模块和带 crossorigin 的资源，
 * 所以脚本打成普通脚本（iife），并去掉 HTML 里的这两个属性。
 */
function classicScript(): Plugin {
  return {
    name: 'classic-script',
    apply: 'build',
    transformIndexHtml: {
      order: 'post',
      handler: (html) =>
        html.replace('<script type="module" crossorigin', '<script defer').replace('<link rel="stylesheet" crossorigin', '<link rel="stylesheet"'),
    },
  };
}

export default defineConfig({
  base: './',
  plugins: [react(), classicScript()],
  build: {
    modulePreload: false,
    cssCodeSplit: false,
    chunkSizeWarningLimit: 1500, // 单个脚本含 Excel 解析库；本地读取，不走网络
    rollupOptions: { output: { format: 'iife', entryFileNames: 'assets/app.js', assetFileNames: 'assets/app.[ext]' } },
  },
  test: { environment: 'node', passWithNoTests: true },
});
