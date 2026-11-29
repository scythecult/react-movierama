import react from '@vitejs/plugin-react';
import { defineConfig } from 'vite';
import svgr from 'vite-plugin-svgr';
import { PUBLIC_ENV_KEYS } from './src/common/env.ts';
import { Config } from './src/server/env.ts';

const isProduction = Config.nodeEnv === 'production';

// Inline public env into the client and entryServer bundles.
// A missing var is replaced with the identifier `undefined`, and Zod applies its default.
// Vitest copies every `process.env.*` define back onto `process.env`. Skip `define` while
// it is running: unit tests assign real strings in `src/tests/vitest.setup.ts` instead.
const processEnvDefine: Record<string, string> = {};

if (!process.env.VITEST) {
  for (const name of PUBLIC_ENV_KEYS) {
    const value = process.env[name];

    processEnvDefine[`process.env.${name}`] = value !== undefined ? JSON.stringify(value) : 'undefined';
  }
}

export default defineConfig({
  define: processEnvDefine,

  base: Config.baseUrl,

  build: {
    sourcemap: true,
    minify: isProduction,
  },

  css: {
    modules: {
      localsConvention: 'camelCaseOnly',
      generateScopedName: 'styles_[local]--[hash:base64:4]',
    },
  },

  plugins: [
    react(),
    svgr({
      svgrOptions: {
        exportType: 'default',
        ref: true,
        svgo: false,
        titleProp: true,
      },
      include: '**/*.svg',
    }),
  ],
});
