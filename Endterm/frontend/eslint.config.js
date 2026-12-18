import js from '@eslint/js'
import reactHooks from 'eslint-plugin-react-hooks'
import { defineConfig, globalIgnores } from 'eslint/config'
import globals from 'globals'
import tseslint from 'typescript-eslint'

export default defineConfig([
  globalIgnores(['dist', 'playwright-report', 'test-results']),
  js.configs.recommended,
  tseslint.configs.recommended,
  {
    files: ['src/**/*.{ts,tsx}'],
    extends: [reactHooks.configs.flat.recommended],
    languageOptions: { globals: globals.browser },
    rules: {
      // Requirement: UI code talks to the backend only through src/services
      'no-restricted-globals': ['error', { name: 'fetch', message: 'Use a service from src/services.' }],
    },
  },
  { files: ['src/services/api.ts', 'src/test/**'], rules: { 'no-restricted-globals': 'off' } },
])
