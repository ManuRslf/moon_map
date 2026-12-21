import js from '@eslint/js';
import prettier from 'eslint-config-prettier';
import reactHooks from 'eslint-plugin-react-hooks';
import reactRefresh from 'eslint-plugin-react-refresh';
import globals from 'globals';
import tseslint from 'typescript-eslint';

const uiOnly = ['react', 'react-dom', 'react-dom/*', 'zustand', 'zustand/*'];
/**
 * Cesium is megabytes: only `import('@cesium/core')` and `import('@cesium/engine')` inside
 * features/view3d, when 3D is opened.
 * Not the `cesium` package: it adds Cesium's widgets, whose Knockout runs eval() as it loads, which
 * the site's security policy forbids.
 */
const CESIUM_MESSAGE =
  "Load Cesium with import('@cesium/core'/'@cesium/engine') in features/view3d.";
const noStaticCesium = [
  { name: '@cesium/core', message: CESIUM_MESSAGE, allowTypeImports: true },
  { name: '@cesium/engine', message: CESIUM_MESSAGE, allowTypeImports: true },
  { name: 'cesium', message: CESIUM_MESSAGE },
];

export default tseslint.config(
  { ignores: ['dist', 'coverage', 'playwright-report', 'test-results', 'node_modules'] },
  js.configs.recommended,
  ...tseslint.configs.strictTypeChecked,
  ...tseslint.configs.stylisticTypeChecked,
  {
    languageOptions: {
      parserOptions: { projectService: true, tsconfigRootDir: import.meta.dirname },
    },
    rules: {
      '@typescript-eslint/restrict-template-expressions': ['error', { allowNumber: true }],
      '@typescript-eslint/no-unused-vars': ['error', { ignoreRestSiblings: true }],
      '@typescript-eslint/no-confusing-void-expression': ['error', { ignoreArrowShorthand: true }],
    },
  },
  {
    files: ['src/**/*.{ts,tsx}'],
    languageOptions: { globals: globals.browser },
    ...reactHooks.configs.flat.recommended,
  },
  { files: ['src/**/*.tsx'], ...reactRefresh.configs.vite },
  { files: ['**/*.js'], ...tseslint.configs.disableTypeChecked },
  {
    files: ['scripts/**', 'e2e/**', '*.config.{js,ts}'],
    languageOptions: { globals: globals.node },
  },
  {
    files: ['src/**'],
    rules: { 'no-restricted-imports': ['error', { paths: noStaticCesium }] },
  },
  // Architecture: src/core is pure TS; providers never depend on UI.
  {
    files: ['src/core/**'],
    rules: {
      'no-restricted-imports': [
        'error',
        {
          paths: [...uiOnly, 'zod', 'idb-keyval', 'cesium', '@cesium/core', '@cesium/engine'],
          patterns: ['**/features/**', '**/providers/**', '**/app/**'],
        },
      ],
      'no-restricted-globals': ['error', 'window', 'document', 'fetch', 'localStorage'],
      'no-restricted-properties': ['error', { object: 'Date', property: 'now' }],
    },
  },
  {
    files: ['src/providers/**'],
    rules: {
      'no-restricted-imports': [
        'error',
        { paths: [...uiOnly, ...noStaticCesium], patterns: ['**/features/**', '**/app/**'] },
      ],
    },
  },
  prettier,
);
