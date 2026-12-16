import js from '@eslint/js';
import { defineConfig } from 'eslint/config';
import prettier from 'eslint-config-prettier/flat';
import globals from 'globals';
import tseslint from 'typescript-eslint';
import './tools/check-ns.mjs';

export default defineConfig(
  { ignores: ['.codex/**', '.planning/**', 'dist/**', '**/*.d.ts'] },
  {
    files: ['src/**/*.{js,ts}', 'vite.config.ts'],
    extends: [js.configs.recommended, tseslint.configs.recommended, prettier],
    languageOptions: {
      parserOptions: { project: './tsconfig.json', tsconfigRootDir: import.meta.dirname },
    },
    rules: {
      'no-constant-condition': ['error', { checkLoops: false }],
      '@typescript-eslint/no-floating-promises': 'error',
    },
  },
  { files: ['src/**/*.{js,ts}'], languageOptions: { globals: globals.browser } },
  { files: ['vite.config.ts', 'eslint.config.mjs', 'tools/**/*.mjs'], languageOptions: { globals: globals.node } },
  { files: ['eslint.config.mjs', 'tools/**/*.mjs'], extends: [js.configs.recommended, prettier] },
);
