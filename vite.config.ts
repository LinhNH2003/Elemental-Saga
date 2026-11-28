import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import fs from 'node:fs';
import path from 'node:path';
import {defineConfig} from 'vite';

export default defineConfig(() => {
  return {
    plugins: [
      react(),
      tailwindcss(),
      // Copies src/assets into dist/ so root-relative URLs like
      // "/src/assets/images/..." (e.g. generate_image output) still resolve
      // in production builds. Do not remove.
      {
        name: 'copy-unbundled-src-assets',
        apply: 'build',
        writeBundle({dir}): void {
          const srcAssets = path.resolve(import.meta.dirname, 'src/assets');
          if (dir && fs.existsSync(srcAssets)) {
            fs.cpSync(srcAssets, path.resolve(dir, 'src/assets'), {recursive: true, force: true});
          }
        },
      },
    ],
    resolve: {
      alias: {
        '@': import.meta.dirname,
      },
    },
    build: {
      rolldownOptions: {
        output: {
          codeSplitting: {
            includeDependenciesRecursively: false,
            groups: [
              {name: 'react', test: /node_modules[\\/](react|react-dom|scheduler)[\\/]/},
              {name: 'three-core', test: /node_modules[\\/]three[\\/]build[\\/]three\.core\.js$/},
              {name: 'three-renderer', test: /node_modules[\\/]three[\\/]build[\\/]three\.module\.js$/},
              {name: 'scene', test: /[\\/]src[\\/]scene[\\/]|node_modules[\\/]three[\\/]examples[\\/]/},
              {name: 'combat', test: /[\\/]src[\\/]sim[\\/]/},
              {name: 'content', test: /[\\/]src[\\/](assets|content|core)[\\/]/},
              {name: 'ui', test: /[\\/]src[\\/]ui[\\/]/},
            ],
          },
        },
      },
    },
    server: {
      // HMR is disabled in AI Studio via DISABLE_HMR env var.
      // Do not modify—file watching is disabled to prevent flickering during agent edits.
      hmr: process.env.DISABLE_HMR !== 'true',
      // Disable file watching when DISABLE_HMR is true to save CPU during agent edits.
      watch: process.env.DISABLE_HMR === 'true' ? null : {},
    },
  };
});
