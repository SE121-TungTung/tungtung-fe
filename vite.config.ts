/// <reference types="vitest/config" />
import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import { fileURLToPath, URL } from 'node:url'
import svgr from 'vite-plugin-svgr'

// https://vite.dev/config/
export default defineConfig({
    base: '/',
    plugins: [
        react(),
        svgr({
            include: '**/*.svg?react',
        }),
    ],
    resolve: {
        alias: { '@': fileURLToPath(new URL('./src', import.meta.url)) },
        dedupe: ['react', 'react-dom', 'react-router-dom'],
    },
    optimizeDeps: {
        include: ['react', 'react-dom', 'react-router-dom', 'recharts'],
    },
    server: {
        port: 3000,
        watch: {
            usePolling: true,
        },
        proxy: {
            '/api': {
                target: process.env.VITE_API_URL || 'http://localhost:8787',
                changeOrigin: true,
                secure: false,
            },
        },
    },
    build: {
        rollupOptions: {
            output: {
                manualChunks(id) {
                    const normalizedId = id.replace(/\\/g, '/')
                    if (normalizedId.includes('node_modules/')) {
                        if (normalizedId.includes('/three/')) {
                            return 'vendor-three'
                        }
                        if (
                            normalizedId.includes('/framer-motion/') ||
                            normalizedId.includes('/gsap/')
                        ) {
                            return 'vendor-animation'
                        }
                        if (
                            normalizedId.includes('/react/') ||
                            normalizedId.includes('/react-dom/') ||
                            normalizedId.includes('/react-router/') ||
                            normalizedId.includes('/react-router-dom/')
                        ) {
                            return 'vendor-react'
                        }
                        if (normalizedId.includes('/@tanstack/')) {
                            return 'vendor-query'
                        }
                    }
                },
            },
        },
    },
    test: {
        environment: 'jsdom',
        globals: true,
        setupFiles: ['./src/test-setup.ts'],
        exclude: ['**/node_modules/**', '**/dist/**', 'e2e/**'],
        coverage: {
            provider: 'v8',
            reporter: ['text', 'lcov', 'json-summary'],
            include: [
                'src/config/navigation.config.tsx',
                'src/config/permissions.config.tsx',
                'src/utils/prune.ts',
                'src/utils/role.ts',
                'src/utils/exam.helpers.ts',
                'src/utils/examHelpers.ts',
                'src/lib/queryKeys.ts',
                'src/lib/activeExamSession.ts',
                'src/lib/chatbot.markdown.ts',
                'src/lib/scheduleConfig.ts',
                'src/forms/register.schema.ts',
                'src/hooks/useTableParams.ts',
                'src/pages/student/exam/builder/validateTestForm.ts',
                'src/pages/student/exam/builder/builderSerializers.ts',
                'src/pages/student/exam/result/resultHelpers.ts',
                'src/pages/student/class/helpers/class.helpers.ts',
                'src/pages/teacher/tests/testManagementHelpers.ts',
                'src/pages/admin/operations/AdminOperationsPage.tsx',
                'src/pages/student/class/components/StudentAttendanceCard.tsx',
                'src/components/common/card/SalaryBreakdownPanel.tsx',
                'src/components/common/card/KpiBreakdownCard.tsx',
                'src/pages/teacher/classes/modals/QrCodeModal.tsx',
            ],
            thresholds: {
                lines: 80,
                statements: 80,
            },
        },
    },
})
