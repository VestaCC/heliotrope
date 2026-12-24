import js from '@eslint/js';
import globals from 'globals';

export default [
  { ignores: ['dist/', 'node_modules/'] },
  js.configs.recommended,
  {
    languageOptions: { globals: { ...globals.browser, ...globals.node } },
    rules: {
      camelcase: 'error',
      complexity: ['error', 16],
      curly: 'error',
      eqeqeq: 'error',
      'id-length': [
        'error',
        {
          min: 2,
          properties: 'never',
          exceptions: ['x', 'y', 'z', 'i', 'j', 'a', 'b', 't', 'u', 'v', 'w', 'h', '_'],
        },
      ],
      'max-depth': ['error', 4],
      'max-lines': ['error', { max: 400, skipBlankLines: true, skipComments: true }],
      'max-lines-per-function': ['error', { max: 90, skipBlankLines: true, skipComments: true }],
      'max-statements-per-line': ['error', { max: 1 }],
      'no-nested-ternary': 'error',
      'no-unused-vars': 'error',
      'no-var': 'error',
      'object-shorthand': 'error',
      'one-var': ['error', 'never'],
      'prefer-const': 'error',
      'prefer-template': 'error',
    },
  },
  {
    files: ['tools/**'],
    languageOptions: { globals: { heliotrope: 'readonly', Autopilot: 'readonly' } },
  },
  { files: ['src/game/levels.js'], rules: { 'max-lines': 'off' } },
];
