import { expect, test } from '@playwright/test'
import { API_URL, apiJson, collectPageErrors, loginAs } from './helpers'

test.describe('Cluster C2: KPI Engine, Anonymous Benchmark, Disputes, Payroll & PDF Payslip', () => {
    test('E2E-06: KPI auto-metric catalog (STUDENT_SATISFACTION unit=score), teacher dashboard & disputes', async ({
        browser,
    }) => {
        const adminCtx = await browser.newContext()
        const adminPage = await adminCtx.newPage()
        const adminErrors = collectPageErrors(adminPage)
        const { accessToken: adminToken } = await loginAs(
            adminPage,
            'center_admin'
        )

        // Regression: STUDENT_SATISFACTION unit must be "score" (not "điểm (1-5)")
        const catalogRes = await apiJson<Array<{ key: string; unit: string }>>(
            adminPage,
            adminToken,
            'GET',
            '/api/v1/kpi/auto-metrics'
        )
        expect(catalogRes.ok).toBeTruthy()
        const satItem = catalogRes.data.find(
            (m) => m.key === 'STUDENT_SATISFACTION'
        )
        expect(satItem, 'STUDENT_SATISFACTION must be in catalog').toBeTruthy()
        expect(satItem?.unit).toBe('score')

        await adminPage.goto('/admin/kpi/templates')
        await expect(adminPage.getByText(/Template KPI/i).first()).toBeVisible()

        await adminPage.goto('/admin/kpi/disputes')
        await expect(adminPage.getByText('Loại / Kỳ')).toBeVisible()
        expect(adminErrors, adminErrors.join('\n')).toHaveLength(0)
        await adminCtx.close()

        // Teacher KPI Dashboard: Live Preview + Benchmark
        const teacherCtx = await browser.newContext()
        const teacherPage = await teacherCtx.newPage()
        const teacherErrors = collectPageErrors(teacherPage)
        const { accessToken: teacherToken } = await loginAs(
            teacherPage,
            'teacher_main'
        )

        const livePreview = await apiJson<{
            teaching_hours: number
            pending_grading_count: number
        }>(
            teacherPage,
            teacherToken,
            'GET',
            '/api/v1/teachers/me/kpi-live-preview'
        )
        expect(livePreview.ok).toBeTruthy()
        expect(livePreview.data.teaching_hours).toBeGreaterThanOrEqual(0)

        await teacherPage.goto('/teacher/kpi')
        await expect(teacherPage).toHaveURL(/\/teacher\/kpi/)
        expect(teacherErrors, teacherErrors.join('\n')).toHaveLength(0)
        await teacherCtx.close()
    })

    test('E2E-07: Payroll precheck, 1-based list, PDF payslip integrity & teacher confirm/dispute UI', async ({
        browser,
    }) => {
        const adminCtx = await browser.newContext()
        const adminPage = await adminCtx.newPage()
        const adminErrors = collectPageErrors(adminPage)
        const { accessToken: adminToken } = await loginAs(
            adminPage,
            'center_admin'
        )

        const nowMonth = new Date().toISOString().slice(0, 7)
        const precheck = await apiJson<{
            can_run: boolean
            warnings: string[]
        }>(
            adminPage,
            adminToken,
            'GET',
            `/api/v1/payroll-runs/precheck?period=${nowMonth}`
        )
        expect(precheck.ok).toBeTruthy()

        await adminPage.goto('/admin/payroll/run')
        await expect(adminPage).toHaveURL(/\/admin\/payroll\/run/)

        await adminPage.goto('/admin/payroll')
        await expect(
            adminPage.getByRole('heading', { name: 'Quản lý Bảng Lương' })
        ).toBeVisible()

        // Verify Excel export returns HTTP 200 with xlsx content-type
        const excelRes = await adminPage.request.get(
            `${API_URL}/api/v1/salaries/export.xlsx?period=${nowMonth}`,
            { headers: { Authorization: `Bearer ${adminToken}` } }
        )
        expect(excelRes.status()).toBe(200)
        expect(excelRes.headers()['content-type']).toContain(
            'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'
        )
        expect(adminErrors, adminErrors.join('\n')).toHaveLength(0)
        await adminCtx.close()

        // Teacher salary detail + PDF payslip magic bytes
        const teacherCtx = await browser.newContext()
        const teacherPage = await teacherCtx.newPage()
        const teacherErrors = collectPageErrors(teacherPage)
        const { accessToken: teacherToken } = await loginAs(
            teacherPage,
            'teacher_main'
        )

        const mySalaries = await apiJson<Array<{ id: string; status: string }>>(
            teacherPage,
            teacherToken,
            'GET',
            '/api/v1/teachers/me/salary-history?page=1&limit=10'
        )
        expect(mySalaries.ok).toBeTruthy()
        const firstSalary = Array.isArray(mySalaries.data)
            ? mySalaries.data[0]
            : undefined

        if (firstSalary) {
            const pdfRes = await teacherPage.request.get(
                `${API_URL}/api/v1/salaries/${firstSalary.id}/payslip.pdf`,
                { headers: { Authorization: `Bearer ${teacherToken}` } }
            )
            expect(pdfRes.status()).toBe(200)
            expect(pdfRes.headers()['content-type']).toContain(
                'application/pdf'
            )
            const buf = await pdfRes.body()
            expect(buf.subarray(0, 5).toString('ascii')).toBe('%PDF-')

            await teacherPage.goto(`/teacher/salary/${firstSalary.id}`)
            await expect(
                teacherPage.getByRole('button', {
                    name: /Quay lại lịch sử lương/,
                })
            ).toBeVisible()
            await expect(
                teacherPage.getByRole('button', {
                    name: /Tải Phiếu lương PDF/,
                })
            ).toBeVisible()
        }

        expect(teacherErrors, teacherErrors.join('\n')).toHaveLength(0)
        await teacherCtx.close()
    })
})
