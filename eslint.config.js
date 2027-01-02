import js from '@eslint/js'
import globals from 'globals'
import reactHooks from 'eslint-plugin-react-hooks'
import reactRefresh from 'eslint-plugin-react-refresh'
import tseslint from 'typescript-eslint'
import { defineConfig, globalIgnores } from 'eslint/config'

export default defineConfig([
    globalIgnores(['dist']),
    {
        files: ['**/*.{ts,tsx}'],
        extends: [
            js.configs.recommended,
            tseslint.configs.recommended,
            reactHooks.configs['recommended-latest'],
            reactRefresh.configs.vite,
        ],
        languageOptions: {
            ecmaVersion: 2020,
            globals: globals.browser,
        },
        rules: {
            '@typescript-eslint/no-unused-vars': 'warn',
            '@typescript-eslint/no-explicit-any': 'off',
            'no-restricted-globals': ['error', 'alert', 'confirm', 'prompt'],
            'no-restricted-properties': [
                'error',
                {
                    object: 'window',
                    property: 'alert',
                    message:
                        'Use useDialog() or globalAlert instead of window.alert.',
                },
                {
                    object: 'window',
                    property: 'confirm',
                    message:
                        'Use useDialog().confirm instead of window.confirm.',
                },
                {
                    object: 'window',
                    property: 'prompt',
                    message: 'Use Modal/useDialog instead of window.prompt.',
                },
                {
                    object: 'globalThis',
                    property: 'alert',
                    message:
                        'Use useDialog() or globalAlert instead of globalThis.alert.',
                },
                {
                    object: 'globalThis',
                    property: 'confirm',
                    message:
                        'Use useDialog().confirm instead of globalThis.confirm.',
                },
                {
                    object: 'globalThis',
                    property: 'prompt',
                    message:
                        'Use Modal/useDialog instead of globalThis.prompt.',
                },
            ],
        },
    },
])
