import { resolve } from 'node:path';

import js from '@eslint/js';
import pluginQuery from '@tanstack/eslint-plugin-query';
import { defineConfig, globalIgnores } from 'eslint/config';
import reactHooks from 'eslint-plugin-react-hooks';
import reactRefresh from 'eslint-plugin-react-refresh';
import eslintPluginSimpleImportSort from 'eslint-plugin-simple-import-sort';
import storybook from 'eslint-plugin-storybook';
import eslintPluginUnusedImports from 'eslint-plugin-unused-imports';
import globals from 'globals';
import tslint from 'typescript-eslint';

export default defineConfig([
  globalIgnores(['dist']),

  {
    files: ['**/*.{ts,tsx}'],

    extends: [
      js.configs.recommended,
      tslint.configs.recommended,
      reactHooks.configs.flat['recommended-latest'],
      reactRefresh.configs.vite,
      ...storybook.configs['flat/recommended'],
      ...pluginQuery.configs['flat/recommended'],
    ],

    languageOptions: {
      ecmaVersion: 2020,
      globals: globals.browser,
    },

    plugins: {
      'unused-imports': eslintPluginUnusedImports,
      'simple-import-sort': eslintPluginSimpleImportSort,
    },

    rules: {
      // no-console statements
      'no-console': [
        'error',
        {
          allow: ['warn', 'error', 'info'],
        },
      ],

      // no empty rules like: if (bla) {}
      'no-empty': [
        'error',
        {
          allowEmptyCatch: true,
        },
      ],

      // semicolons ALWAYS, this is JS MOTHERFUCKER
      semi: ['error', 'always'],

      'comma-dangle': [
        'error',
        {
          arrays: 'always-multiline',
          objects: 'always-multiline',
          imports: 'always-multiline',
          exports: 'always-multiline',
          functions: 'always-multiline',
        },
      ],

      quotes: ['error', 'single', 'avoid-escape'],

      'max-lines': [
        'error',
        {
          max: 500,
        },
      ],

      'arrow-parens': ['error', 'always'],

      '@typescript-eslint/no-var-requires': 'off',

      '@typescript-eslint/no-require-imports': 'off',

      '@typescript-eslint/consistent-type-imports': 'error',

      'simple-import-sort/imports': [
        'error',
        {
          // Disable blank lines between import groups.
          groups: [['^\\u0000', '^@?\\w', '^[^.]', '^\\.']],
        },
      ],

      'simple-import-sort/exports': ['error'],

      '@typescript-eslint/no-unused-vars': [
        'error',
        {
          caughtErrors: 'none',
          argsIgnorePattern: '^_',
          varsIgnorePattern: '^_',
        },
      ],

      'unused-imports/no-unused-imports': 'error',
    },
  },

  {
    files: ['src/client/**/*.{ts,tsx}', 'src/common/**/*.{ts,tsx}', 'mocks/**/*.{ts,tsx}'],
    rules: {
      'no-restricted-imports': [
        'error',
        {
          patterns: [
            {
              group: ['**/server/env', '**/server/env.ts', '**/server/env.js'],
              message:
                'Server env is read when the API or SSR process starts. Importing it from the Vite graph ships those values in the client bundle. Use src/common/env.ts.',
            },
          ],
        },
      ],
    },
  },

  {
    // User and hashPassword are imported by the browser MSW worker. They must not pull server env.
    files: ['src/server/lib/entities/**/*.{ts,tsx}', 'src/server/lib/helpers/**/*.{ts,tsx}'],
    rules: {
      'no-restricted-imports': [
        'error',
        {
          patterns: [
            {
              group: ['**/env', '**/env.ts', '**/env.js', '**/server/env', '**/server/env.ts', '**/server/env.js'],
              message:
                'This module is reachable from the browser mock graph. Read a single variable locally instead of importing server env.',
            },
          ],
        },
      ],
    },
  },
]);
