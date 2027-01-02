import { createBrowserRouter, Navigate, Outlet } from 'react-router-dom'
import { Suspense } from 'react'
import { ProtectedRoute } from './ProtectedRoute'
import { MainLayout } from './layouts/MainLayout'
import FirstLoginGuard from '@/components/feature/auth/FirstLoginGuard'
import LoadingPage from '@/components/core/LoadingPage'
import RouteErrorBoundary from '@/components/core/RouteErrorBoundary'
import ErrorFallbackView from '@/components/core/ErrorFallbackView'
import { lazyWithRetry } from '@/lib/chunkRecovery'

// Helper for standalone routes that need Suspense fallback
const withSuspense = (Component: React.ComponentType) => (
    <Suspense fallback={<LoadingPage title="Đang tải trang..." />}>
        <Component />
    </Suspense>
)

// ============================================================================
// Lazy Loaded Pages (Code-Splitting)
// ============================================================================

// Auth Pages
const LoginPage = lazyWithRetry(() =>
    import('@/pages/auth/Login').then((m) => ({ default: m.LoginPage }))
)
const RegisterPage = lazyWithRetry(() =>
    import('@/pages/auth/RegisterPage').then((m) => ({
        default: m.RegisterPage,
    }))
)
const AuthCallbackPage = lazyWithRetry(() =>
    import('@/pages/auth/AuthCallbackPage').then((m) => ({
        default: m.AuthCallbackPage,
    }))
)
const ForgotPasswordPage = lazyWithRetry(() =>
    import('@/pages/auth/ForgotPassword').then((m) => ({
        default: m.ForgotPasswordPage,
    }))
)
const ResetPasswordPage = lazyWithRetry(() =>
    import('@/pages/auth/ResetPassword').then((m) => ({
        default: m.ResetPasswordPage,
    }))
)
const OtpPage = lazyWithRetry(() => import('@/pages/auth/OtpPage'))
const LogoutPage = lazyWithRetry(() => import('@/pages/auth/Logout'))

// Core / Common Pages
const GeneralDashboard = lazyWithRetry(() => import('@/pages/Dashboard'))
const ComingSoon = lazyWithRetry(() => import('@/components/core/ComingSoon'))
const NotificationPage = lazyWithRetry(
    () => import('@/pages/notifications/NotificationPage')
)
const ProfilePage = lazyWithRetry(() => import('@/pages/profile/ProfilePage'))
const SettingsPage = lazyWithRetry(
    () => import('@/pages/settings/SettingsPage')
)
const MessagesPage = lazyWithRetry(
    () => import('@/pages/messages/MessagesPage')
)
const WalletPage = lazyWithRetry(() => import('@/pages/finance/WalletPage'))

// Student Pages
const ClassPage = lazyWithRetry(() => import('@/pages/student/class/Class'))
const RoadmapPage = lazyWithRetry(
    () => import('@/pages/student/roadmap/RoadmapPage')
)
const DeckListPage = lazyWithRetry(
    () => import('@/pages/student/flashcards/DeckListPage')
)
const DeckDetailHubPage = lazyWithRetry(
    () => import('@/pages/student/flashcards/DeckDetailHubPage')
)
const FlashcardModePage = lazyWithRetry(
    () => import('@/pages/student/flashcards/FlashcardModePage')
)
const FlipCardStudyPage = lazyWithRetry(
    () => import('@/pages/student/flashcards/FlipCardStudyPage')
)
const DeckStatsPage = lazyWithRetry(
    () => import('@/pages/student/flashcards/DeckStatsPage')
)
const CustomDeckStudyPage = lazyWithRetry(
    () => import('@/pages/student/flashcards/CustomDeckStudyPage')
)
const StudentMistakesPage = lazyWithRetry(
    () => import('@/pages/student/mistakes/StudentMistakesPage')
)
const ExamPracticePage = lazyWithRetry(
    () => import('@/pages/student/exam/ExamPracticePage')
)
const StudentTestDetailPage = lazyWithRetry(
    () => import('@/pages/student/exam/StudentTestDetailPage')
)
const TestResultPage = lazyWithRetry(
    () => import('@/pages/student/exam/TestResultPage')
)
const TestDetailPage = lazyWithRetry(
    () => import('@/pages/student/exam/TestDetailPage')
)
const CreateTestPage = lazyWithRetry(
    () => import('@/pages/student/exam/CreateTestPage')
)
const EditTestPage = lazyWithRetry(
    () => import('@/pages/student/exam/EditTestPage')
)
const TestTakerWrapper = lazyWithRetry(
    () => import('@/pages/student/exam/do/TestTakerWrapper')
)
const StudentInvoicePage = lazyWithRetry(
    () => import('@/pages/student/finance/StudentInvoicePage')
)
const PaymentCallbackPage = lazyWithRetry(
    () => import('@/pages/student/finance/PaymentCallbackPage')
)
const PronunciationPracticePage = lazyWithRetry(
    () => import('@/pages/student/pronunciation/PronunciationPracticePage')
)
const PronunciationHistoryPage = lazyWithRetry(
    () => import('@/pages/student/pronunciation/PronunciationHistoryPage')
)
const PronunciationAssessmentPage = lazyWithRetry(
    () => import('@/pages/student/pronunciation/PronunciationAssessmentPage')
)
const AdaptiveQuizPage = lazyWithRetry(
    () => import('@/pages/student/adaptive-quiz/AdaptiveQuizPage')
)
const AdaptiveQuizRoomPage = lazyWithRetry(
    () => import('@/pages/student/adaptive-quiz/AdaptiveQuizRoomPage')
)
const AdaptiveQuizResultPage = lazyWithRetry(
    () => import('@/pages/student/adaptive-quiz/AdaptiveQuizResultPage')
)
const PlacementTestPage = lazyWithRetry(
    () => import('@/pages/student/placement-test/PlacementTestPage')
)

// Teacher Pages
const TeacherClassPage = lazyWithRetry(
    () => import('@/pages/teacher/classes/TeacherClassPage')
)
const TeacherClassDetailPage = lazyWithRetry(
    () => import('@/pages/teacher/classes/TeacherClassDetailPage')
)
const TeacherSchedulePage = lazyWithRetry(
    () => import('@/pages/teacher/schedule/TeacherSchedulePage')
)
const TeacherGradingPage = lazyWithRetry(
    () => import('@/pages/teacher/grading/TeacherGradingPage')
)
const TeacherGradingQueuePage = lazyWithRetry(
    () => import('@/pages/teacher/grading/TeacherGradingQueuePage')
)
const TeacherTestManagementPage = lazyWithRetry(
    () => import('@/pages/teacher/tests/TeacherTestManagementPage')
)
const GradeAttemptPage = lazyWithRetry(
    () => import('@/pages/teacher/grading/GradeAttemptPage')
)
const TeacherKpiDashboard = lazyWithRetry(
    () => import('@/pages/teacher/kpi/TeacherKpiDashboard')
)
const TeacherSalaryHistoryPage = lazyWithRetry(
    () => import('@/pages/teacher/salary/TeacherSalaryHistoryPage')
)
const TeacherSalaryDetailPage = lazyWithRetry(
    () => import('@/pages/teacher/salary/TeacherSalaryDetailPage')
)

// Admin Pages
const UserManagementPage = lazyWithRetry(() =>
    import('@/pages/admin/users/UserManagementPage').then((m) => ({
        default: m.UserManagementPage,
    }))
)
const RoomManagementPage = lazyWithRetry(
    () => import('@/pages/admin/rooms/RoomManagementPage')
)
const CourseManagementPage = lazyWithRetry(
    () => import('@/pages/admin/courses/CourseManagementPage')
)
const ClassManagementPage = lazyWithRetry(
    () => import('@/pages/admin/classes/ClassManagementPage')
)
const ScheduleManagementPage = lazyWithRetry(
    () => import('@/pages/admin/schedule/ScheduleManagementPage')
)
const ScheduleRunsPage = lazyWithRetry(
    () => import('@/pages/admin/schedule/ScheduleRunsPage')
)
const ScheduleConfigPage = lazyWithRetry(
    () => import('@/pages/admin/schedule/ScheduleConfigPage')
)
const ScheduleRunCreatePage = lazyWithRetry(
    () => import('@/pages/admin/schedule/ScheduleRunCreatePage')
)
const SubstitutionRequestsPage = lazyWithRetry(
    () => import('@/pages/admin/schedule/SubstitutionRequestsPage')
)
const ScheduleGeneratorPage = lazyWithRetry(
    () => import('@/pages/admin/schedule/ScheduleGeneratorPage')
)
const GASchedulePage = lazyWithRetry(
    () => import('@/pages/admin/schedule/GASchedulePage')
)
const AuditLogPage = lazyWithRetry(
    () => import('@/pages/admin/audit/AuditLogPage')
)
const SystemConfigPage = lazyWithRetry(
    () => import('@/pages/admin/system/SystemConfigPage')
)
const StreakConfigPage = lazyWithRetry(
    () => import('@/pages/admin/system/StreakConfigPage')
)
const ChatbotUploadPage = lazyWithRetry(
    () => import('@/pages/admin/system/ChatbotUploadPage')
)
const SystemHealthPage = lazyWithRetry(
    () => import('@/pages/admin/system/SystemHealthPage')
)
const RbacMatrixPage = lazyWithRetry(
    () => import('@/pages/admin/system/RbacMatrixPage')
)
const AdminInvoicePage = lazyWithRetry(
    () => import('@/pages/admin/finance/AdminInvoicePage')
)
const AdminFinanceReportPage = lazyWithRetry(
    () => import('@/pages/admin/finance/AdminFinanceReportPage')
)
const AdminAnalyticsPage = lazyWithRetry(
    () => import('@/pages/admin/analytics/AdminAnalyticsPage')
)
const AdminLeadsPage = lazyWithRetry(() =>
    import('@/pages/admin/leads/AdminLeadsPage').then((m) => ({
        default: m.AdminLeadsPage,
    }))
)
const AdminKpiOverviewPage = lazyWithRetry(
    () => import('@/pages/admin/kpi/AdminKpiOverviewPage')
)
const AdminKpiCalculationPage = lazyWithRetry(
    () => import('@/pages/admin/kpi/AdminKpiCalculationPage')
)
const AdminKpiRecordDetailPage = lazyWithRetry(
    () => import('@/pages/admin/kpi/AdminKpiRecordDetailPage')
)
const AdminKpiTemplatePage = lazyWithRetry(
    () => import('@/pages/admin/kpi/AdminKpiTemplatePage')
)
const AdminSupportCalcPage = lazyWithRetry(
    () => import('@/pages/admin/kpi/AdminSupportCalcPage')
)
const AdminKpiDisputesPage = lazyWithRetry(
    () => import('@/pages/admin/kpi/AdminKpiDisputesPage')
)
const AdminPayrollListPage = lazyWithRetry(
    () => import('@/pages/admin/salary/AdminPayrollListPage')
)
const AdminPayrollRunPage = lazyWithRetry(
    () => import('@/pages/admin/salary/AdminPayrollRunPage')
)
const AdminPayrollRunDetailPage = lazyWithRetry(
    () => import('@/pages/admin/salary/AdminPayrollRunDetailPage')
)
const AdminSalaryDetailPage = lazyWithRetry(
    () => import('@/pages/admin/salary/AdminSalaryDetailPage')
)
const AdminOperationsPage = lazyWithRetry(
    () => import('@/pages/admin/operations/AdminOperationsPage')
)
const CalibrationDashboardPage = lazyWithRetry(
    () => import('@/pages/admin/adaptive-quiz/CalibrationDashboardPage')
)

// ============================================================================
// Router Configuration
// ============================================================================

import GuestTestListPage from '@/pages/public/GuestTestListPage'
import GuestTestTakerWrapper from '@/pages/public/GuestTestTakerWrapper'
import GuestTestResultPage from '@/pages/public/GuestTestResultPage'
import RootEntryRoute from '@/pages/public/RootEntryRoute'

export const router = createBrowserRouter([
    {
        errorElement: <RouteErrorBoundary />,
        element: (
            <Suspense fallback={<LoadingPage title="Đang khởi tạo..." />}>
                <FirstLoginGuard />
                <Outlet />
            </Suspense>
        ),
        children: [
            {
                path: '/',
                element: <RootEntryRoute />,
            },
            { path: '/login', element: withSuspense(LoginPage) },
            { path: '/register', element: withSuspense(RegisterPage) },
            {
                path: '/auth/callback',
                element: withSuspense(AuthCallbackPage),
            },
            {
                path: '/forgot-password',
                element: withSuspense(ForgotPasswordPage),
            },
            { path: '/otp', element: withSuspense(OtpPage) },
            { path: '/logout', element: withSuspense(LogoutPage) },
            {
                path: '/reset-password',
                element: withSuspense(ResetPasswordPage),
            },

            // General routes
            { path: '/test', element: withSuspense(ExamPracticePage) },
            {
                path: '/coming-soon',
                element: withSuspense(ComingSoon),
            },

            // Standalone test taker routes (no MainLayout)
            {
                path: '/student/tests/:testId/take/:attemptId',
                element: withSuspense(TestTakerWrapper),
            },
            {
                path: '/test/:testId/attempt/:attemptId',
                element: withSuspense(TestTakerWrapper),
            },

            // Guest routes
            { path: '/public/tests', element: <GuestTestListPage /> },
            {
                path: '/public/profile',
                element: <Navigate to="/" replace />,
            },
            {
                path: '/public/tests/:testId/take/:attemptId',
                element: <GuestTestTakerWrapper />,
            },
            {
                path: '/public/tests/results/:attemptId',
                element: <GuestTestResultPage />,
            },

            // Authenticated routes with MainLayout
            {
                element: (
                    <ProtectedRoute>
                        <MainLayout />
                    </ProtectedRoute>
                ),
                children: [
                    {
                        path: '/profile',
                        element: <ProfilePage />,
                    },
                    {
                        path: '/settings',
                        element: <SettingsPage />,
                    },
                    {
                        path: '/finance/wallet',
                        element: <WalletPage />,
                    },

                    {
                        path: '/messages',
                        element: <MessagesPage />,
                    },
                    {
                        path: '/messages/direct/:userId',
                        element: <MessagesPage />,
                    },
                    {
                        path: '/notifications',
                        element: <NotificationPage />,
                    },
                    {
                        path: '/dashboard',
                        element: <GeneralDashboard />,
                    },
                    {
                        path: '/',
                        element: <Navigate to="/dashboard" replace />,
                    },

                    // Student routes
                    {
                        path: '/student',
                        element: <Navigate to="/dashboard" replace />,
                    },
                    {
                        path: '/student/class',
                        element: (
                            <ProtectedRoute allowedRoles={['student']}>
                                <ClassPage />
                            </ProtectedRoute>
                        ),
                    },
                    {
                        path: '/student/class/:classId',
                        element: (
                            <ProtectedRoute allowedRoles={['student']}>
                                <ClassPage />
                            </ProtectedRoute>
                        ),
                    },
                    {
                        path: '/student/flashcards',
                        element: (
                            <ProtectedRoute
                                allowedRoles={[
                                    'student',
                                    'guest_student',
                                    'teacher',
                                    'ta',
                                    'center_admin',
                                    'system_admin',
                                ]}
                            >
                                <DeckListPage />
                            </ProtectedRoute>
                        ),
                    },
                    {
                        path: '/student/flashcards/stats',
                        element: (
                            <ProtectedRoute
                                allowedRoles={['student', 'guest_student']}
                            >
                                <DeckStatsPage />
                            </ProtectedRoute>
                        ),
                    },
                    {
                        path: '/student/flashcards/custom/:deckId',
                        element: (
                            <ProtectedRoute
                                allowedRoles={['student', 'guest_student']}
                            >
                                <DeckDetailHubPage isCustom />
                            </ProtectedRoute>
                        ),
                    },
                    {
                        path: '/student/flashcards/custom/:deckId/study',
                        element: (
                            <ProtectedRoute
                                allowedRoles={['student', 'guest_student']}
                            >
                                <CustomDeckStudyPage />
                            </ProtectedRoute>
                        ),
                    },
                    {
                        path: '/student/flashcards/custom/:deckId/:mode',
                        element: (
                            <ProtectedRoute
                                allowedRoles={['student', 'guest_student']}
                            >
                                <FlashcardModePage isCustom />
                            </ProtectedRoute>
                        ),
                    },
                    {
                        path: '/student/flashcards/:deckId',
                        element: (
                            <ProtectedRoute
                                allowedRoles={[
                                    'student',
                                    'guest_student',
                                    'teacher',
                                    'ta',
                                    'center_admin',
                                    'system_admin',
                                ]}
                            >
                                <DeckDetailHubPage />
                            </ProtectedRoute>
                        ),
                    },
                    {
                        path: '/student/flashcards/:deckId/study',
                        element: (
                            <ProtectedRoute
                                allowedRoles={['student', 'guest_student']}
                            >
                                <FlipCardStudyPage />
                            </ProtectedRoute>
                        ),
                    },
                    {
                        path: '/student/flashcards/:deckId/stats',
                        element: (
                            <ProtectedRoute
                                allowedRoles={['student', 'guest_student']}
                            >
                                <DeckStatsPage />
                            </ProtectedRoute>
                        ),
                    },
                    {
                        path: '/student/flashcards/:deckId/:mode',
                        element: (
                            <ProtectedRoute
                                allowedRoles={['student', 'guest_student']}
                            >
                                <FlashcardModePage />
                            </ProtectedRoute>
                        ),
                    },
                    {
                        path: '/student/mistakes',
                        element: (
                            <ProtectedRoute allowedRoles={['student']}>
                                <StudentMistakesPage />
                            </ProtectedRoute>
                        ),
                    },
                    {
                        path: '/student/tests',
                        element: <ExamPracticePage />,
                    },
                    {
                        path: '/student/tests/:testId',
                        element: <StudentTestDetailPage />,
                    },
                    {
                        path: '/student/exams/:testId/take/:attemptId/results',
                        element: <TestResultPage />,
                    },
                    {
                        path: '/student/tests/results/:attemptId',
                        element: <TestResultPage />,
                    },
                    {
                        path: '/student/tests/attempts/:attemptId',
                        element: <TestResultPage />,
                    },
                    {
                        path: '/student/notifications',
                        element: (
                            <ProtectedRoute allowedRoles={['student']}>
                                <NotificationPage />
                            </ProtectedRoute>
                        ),
                    },
                    {
                        path: '/student/messages',
                        element: (
                            <ProtectedRoute
                                allowedRoles={['student', 'guest_student']}
                            >
                                <MessagesPage />
                            </ProtectedRoute>
                        ),
                    },
                    {
                        path: '/student/messages/direct/:userId',
                        element: (
                            <ProtectedRoute
                                allowedRoles={['student', 'guest_student']}
                            >
                                <MessagesPage />
                            </ProtectedRoute>
                        ),
                    },
                    {
                        path: '/student/roadmap',
                        element: (
                            <ProtectedRoute
                                allowedRoles={['student', 'guest_student']}
                            >
                                <RoadmapPage />
                            </ProtectedRoute>
                        ),
                    },
                    {
                        path: '/student/pronunciation',
                        element: (
                            <ProtectedRoute
                                allowedRoles={['student', 'guest_student']}
                            >
                                <PronunciationPracticePage />
                            </ProtectedRoute>
                        ),
                    },
                    {
                        path: '/student/pronunciation/history',
                        element: (
                            <ProtectedRoute
                                allowedRoles={['student', 'guest_student']}
                            >
                                <PronunciationHistoryPage />
                            </ProtectedRoute>
                        ),
                    },
                    {
                        path: '/student/pronunciation/assessment',
                        element: (
                            <ProtectedRoute
                                allowedRoles={['student', 'guest_student']}
                            >
                                <PronunciationAssessmentPage />
                            </ProtectedRoute>
                        ),
                    },
                    {
                        path: '/student/finance/invoices',
                        element: (
                            <ProtectedRoute
                                allowedRoles={['student', 'guest_student']}
                            >
                                <StudentInvoicePage />
                            </ProtectedRoute>
                        ),
                    },
                    {
                        path: '/student/finance/callback',
                        element: (
                            <ProtectedRoute
                                allowedRoles={['student', 'guest_student']}
                            >
                                <PaymentCallbackPage />
                            </ProtectedRoute>
                        ),
                    },
                    {
                        path: '/student/assessments',
                        element: (
                            <ProtectedRoute
                                allowedRoles={['student', 'guest_student']}
                            >
                                <AdaptiveQuizPage />
                            </ProtectedRoute>
                        ),
                    },
                    {
                        path: '/student/adaptive-quiz',
                        element: (
                            <ProtectedRoute
                                allowedRoles={['student', 'guest_student']}
                            >
                                <AdaptiveQuizPage />
                            </ProtectedRoute>
                        ),
                    },
                    {
                        path: '/student/adaptive-quiz/:id',
                        element: (
                            <ProtectedRoute
                                allowedRoles={['student', 'guest_student']}
                            >
                                <AdaptiveQuizRoomPage />
                            </ProtectedRoute>
                        ),
                    },
                    {
                        path: '/student/adaptive-quiz/:id/result',
                        element: (
                            <ProtectedRoute
                                allowedRoles={['student', 'guest_student']}
                            >
                                <AdaptiveQuizResultPage />
                            </ProtectedRoute>
                        ),
                    },
                    {
                        path: '/student/placement-test',
                        element: (
                            <ProtectedRoute
                                allowedRoles={['student', 'guest_student']}
                            >
                                <PlacementTestPage />
                            </ProtectedRoute>
                        ),
                    },

                    // Teacher routes
                    {
                        path: '/teacher',
                        element: <Navigate to="/dashboard" replace />,
                    },
                    {
                        path: '/teacher/classes',
                        element: (
                            <ProtectedRoute allowedRoles={['teacher', 'ta']}>
                                <TeacherClassPage />
                            </ProtectedRoute>
                        ),
                    },
                    {
                        path: '/teacher/classes/:classId',
                        element: (
                            <ProtectedRoute allowedRoles={['teacher', 'ta']}>
                                <TeacherClassDetailPage />
                            </ProtectedRoute>
                        ),
                    },
                    {
                        path: '/teacher/schedule',
                        element: (
                            <ProtectedRoute allowedRoles={['teacher', 'ta']}>
                                <TeacherSchedulePage />
                            </ProtectedRoute>
                        ),
                    },
                    {
                        path: '/teacher/tests',
                        element: (
                            <ProtectedRoute
                                allowedRoles={[
                                    'teacher',
                                    'ta',
                                    'office_admin',
                                    'center_admin',
                                    'system_admin',
                                ]}
                            >
                                <TeacherTestManagementPage />
                            </ProtectedRoute>
                        ),
                    },
                    {
                        path: '/teacher/tests/create',
                        element: (
                            <ProtectedRoute
                                allowedRoles={[
                                    'teacher',
                                    'ta',
                                    'center_admin',
                                    'system_admin',
                                ]}
                            >
                                <CreateTestPage />
                            </ProtectedRoute>
                        ),
                    },
                    {
                        path: '/teacher/tests/:testId/view',
                        element: (
                            <ProtectedRoute
                                allowedRoles={[
                                    'teacher',
                                    'ta',
                                    'office_admin',
                                    'center_admin',
                                    'system_admin',
                                ]}
                            >
                                <TestDetailPage />
                            </ProtectedRoute>
                        ),
                    },
                    {
                        path: '/teacher/tests/:testId/edit',
                        element: (
                            <ProtectedRoute
                                allowedRoles={[
                                    'teacher',
                                    'ta',
                                    'center_admin',
                                    'system_admin',
                                ]}
                            >
                                <EditTestPage />
                            </ProtectedRoute>
                        ),
                    },
                    {
                        path: '/teacher/grading',
                        element: (
                            <ProtectedRoute
                                allowedRoles={[
                                    'teacher',
                                    'ta',
                                    'center_admin',
                                    'system_admin',
                                ]}
                            >
                                <TeacherGradingQueuePage />
                            </ProtectedRoute>
                        ),
                    },
                    {
                        path: '/teacher/grading/:testId',
                        element: (
                            <ProtectedRoute allowedRoles={['teacher', 'ta']}>
                                <TeacherGradingPage />
                            </ProtectedRoute>
                        ),
                    },
                    {
                        path: '/teacher/grading/:testId/attempts/:attemptId',
                        element: (
                            <ProtectedRoute allowedRoles={['teacher', 'ta']}>
                                <GradeAttemptPage />
                            </ProtectedRoute>
                        ),
                    },
                    {
                        path: '/teacher/kpi',
                        element: (
                            <ProtectedRoute allowedRoles={['teacher', 'ta']}>
                                <TeacherKpiDashboard />
                            </ProtectedRoute>
                        ),
                    },
                    {
                        path: '/teacher/salary',
                        element: (
                            <ProtectedRoute allowedRoles={['teacher', 'ta']}>
                                <TeacherSalaryHistoryPage />
                            </ProtectedRoute>
                        ),
                    },
                    {
                        path: '/teacher/salary/:salaryId',
                        element: (
                            <ProtectedRoute allowedRoles={['teacher', 'ta']}>
                                <TeacherSalaryDetailPage />
                            </ProtectedRoute>
                        ),
                    },

                    // Admin routes
                    {
                        path: '/admin',
                        element: (
                            <ProtectedRoute
                                allowedRoles={[
                                    'office_admin',
                                    'center_admin',
                                    'system_admin',
                                ]}
                            >
                                <Navigate to="/dashboard" replace />
                            </ProtectedRoute>
                        ),
                    },
                    {
                        path: '/admin/leads',
                        element: (
                            <ProtectedRoute
                                allowedRoles={[
                                    'office_admin',
                                    'center_admin',
                                    'system_admin',
                                ]}
                            >
                                <AdminLeadsPage />
                            </ProtectedRoute>
                        ),
                    },
                    {
                        path: '/admin/users',
                        element: (
                            <ProtectedRoute
                                allowedRoles={[
                                    'office_admin',
                                    'center_admin',
                                    'system_admin',
                                ]}
                            >
                                <UserManagementPage />
                            </ProtectedRoute>
                        ),
                    },
                    {
                        path: '/admin/rooms',
                        element: (
                            <ProtectedRoute
                                allowedRoles={[
                                    'office_admin',
                                    'center_admin',
                                    'system_admin',
                                ]}
                            >
                                <RoomManagementPage />
                            </ProtectedRoute>
                        ),
                    },
                    {
                        path: '/admin/courses',
                        element: (
                            <ProtectedRoute
                                allowedRoles={[
                                    'office_admin',
                                    'center_admin',
                                    'system_admin',
                                ]}
                            >
                                <CourseManagementPage />
                            </ProtectedRoute>
                        ),
                    },
                    {
                        path: '/admin/classes',
                        element: (
                            <ProtectedRoute
                                allowedRoles={[
                                    'office_admin',
                                    'center_admin',
                                    'system_admin',
                                ]}
                            >
                                <ClassManagementPage />
                            </ProtectedRoute>
                        ),
                    },
                    {
                        path: '/admin/schedule',
                        element: (
                            <ProtectedRoute
                                allowedRoles={[
                                    'office_admin',
                                    'center_admin',
                                    'system_admin',
                                ]}
                            >
                                <ScheduleManagementPage />
                            </ProtectedRoute>
                        ),
                    },
                    {
                        path: '/admin/schedule/auto',
                        element: (
                            <ProtectedRoute
                                allowedRoles={[
                                    'office_admin',
                                    'center_admin',
                                    'system_admin',
                                ]}
                            >
                                <ScheduleRunsPage />
                            </ProtectedRoute>
                        ),
                    },
                    {
                        path: '/admin/schedule/auto/new',
                        element: (
                            <ProtectedRoute
                                allowedRoles={[
                                    'office_admin',
                                    'center_admin',
                                    'system_admin',
                                ]}
                            >
                                <ScheduleRunCreatePage />
                            </ProtectedRoute>
                        ),
                    },
                    {
                        path: '/admin/schedule/substitutions',
                        element: (
                            <ProtectedRoute
                                allowedRoles={[
                                    'office_admin',
                                    'center_admin',
                                    'system_admin',
                                ]}
                            >
                                <SubstitutionRequestsPage />
                            </ProtectedRoute>
                        ),
                    },
                    {
                        path: '/admin/schedule/config',
                        element: (
                            <ProtectedRoute
                                allowedRoles={['center_admin', 'system_admin']}
                            >
                                <ScheduleConfigPage />
                            </ProtectedRoute>
                        ),
                    },
                    {
                        path: '/admin/schedule/generate',
                        element: (
                            <ProtectedRoute
                                allowedRoles={[
                                    'office_admin',
                                    'center_admin',
                                    'system_admin',
                                ]}
                            >
                                <ScheduleGeneratorPage />
                            </ProtectedRoute>
                        ),
                    },
                    {
                        path: '/admin/schedule/ga',
                        element: (
                            <ProtectedRoute
                                allowedRoles={[
                                    'office_admin',
                                    'center_admin',
                                    'system_admin',
                                ]}
                            >
                                <GASchedulePage />
                            </ProtectedRoute>
                        ),
                    },
                    {
                        path: '/admin/audit-logs',
                        element: (
                            <ProtectedRoute
                                allowedRoles={['system_admin', 'center_admin']}
                            >
                                <AuditLogPage />
                            </ProtectedRoute>
                        ),
                    },
                    {
                        path: '/admin/system',
                        element: (
                            <ProtectedRoute
                                allowedRoles={['system_admin', 'center_admin']}
                            >
                                <SystemConfigPage />
                            </ProtectedRoute>
                        ),
                    },
                    {
                        path: '/admin/system/streak',
                        element: (
                            <ProtectedRoute
                                allowedRoles={['system_admin', 'center_admin']}
                            >
                                <StreakConfigPage />
                            </ProtectedRoute>
                        ),
                    },
                    {
                        path: '/admin/system/chatbot-documents',
                        element: (
                            <ProtectedRoute
                                allowedRoles={['system_admin', 'center_admin']}
                            >
                                <ChatbotUploadPage />
                            </ProtectedRoute>
                        ),
                    },
                    {
                        path: '/admin/system/health',
                        element: (
                            <ProtectedRoute allowedRoles={['system_admin']}>
                                <SystemHealthPage />
                            </ProtectedRoute>
                        ),
                    },
                    {
                        path: '/admin/system/roles',
                        element: (
                            <ProtectedRoute allowedRoles={['system_admin']}>
                                <RbacMatrixPage />
                            </ProtectedRoute>
                        ),
                    },
                    {
                        path: '/admin/kpi',
                        element: (
                            <ProtectedRoute
                                allowedRoles={[
                                    'system_admin',
                                    'center_admin',
                                    'office_admin',
                                ]}
                            >
                                <AdminKpiOverviewPage />
                            </ProtectedRoute>
                        ),
                    },
                    {
                        path: '/admin/kpi/calculation',
                        element: (
                            <ProtectedRoute
                                allowedRoles={['system_admin', 'center_admin']}
                            >
                                <AdminKpiCalculationPage />
                            </ProtectedRoute>
                        ),
                    },
                    {
                        path: '/admin/kpi/records/:recordId',
                        element: (
                            <ProtectedRoute
                                allowedRoles={[
                                    'system_admin',
                                    'center_admin',
                                    'office_admin',
                                ]}
                            >
                                <AdminKpiRecordDetailPage />
                            </ProtectedRoute>
                        ),
                    },
                    {
                        path: '/admin/kpi/disputes',
                        element: (
                            <ProtectedRoute
                                allowedRoles={[
                                    'system_admin',
                                    'center_admin',
                                    'office_admin',
                                ]}
                            >
                                <AdminKpiDisputesPage />
                            </ProtectedRoute>
                        ),
                    },
                    {
                        path: '/admin/kpi/templates',
                        element: (
                            <ProtectedRoute
                                allowedRoles={['system_admin', 'center_admin']}
                            >
                                <AdminKpiTemplatePage />
                            </ProtectedRoute>
                        ),
                    },
                    {
                        path: '/admin/finance/invoices',
                        element: (
                            <ProtectedRoute
                                allowedRoles={[
                                    'system_admin',
                                    'center_admin',
                                    'office_admin',
                                ]}
                            >
                                <AdminInvoicePage />
                            </ProtectedRoute>
                        ),
                    },
                    {
                        path: '/admin/analytics',
                        element: (
                            <ProtectedRoute
                                allowedRoles={[
                                    'system_admin',
                                    'center_admin',
                                    'office_admin',
                                ]}
                            >
                                <AdminAnalyticsPage />
                            </ProtectedRoute>
                        ),
                    },
                    {
                        path: '/admin/finance/reports',
                        element: (
                            <ProtectedRoute
                                allowedRoles={['system_admin', 'center_admin']}
                            >
                                <AdminFinanceReportPage />
                            </ProtectedRoute>
                        ),
                    },
                    {
                        path: '/admin/kpi/support-calc',
                        element: (
                            <ProtectedRoute
                                allowedRoles={[
                                    'system_admin',
                                    'center_admin',
                                    'office_admin',
                                ]}
                            >
                                <AdminSupportCalcPage />
                            </ProtectedRoute>
                        ),
                    },
                    {
                        path: '/admin/operations',
                        element: (
                            <ProtectedRoute
                                allowedRoles={[
                                    'system_admin',
                                    'center_admin',
                                    'office_admin',
                                ]}
                            >
                                <AdminOperationsPage />
                            </ProtectedRoute>
                        ),
                    },
                    {
                        path: '/admin/payroll',
                        element: (
                            <ProtectedRoute
                                allowedRoles={[
                                    'system_admin',
                                    'center_admin',
                                    'office_admin',
                                ]}
                            >
                                <AdminPayrollListPage />
                            </ProtectedRoute>
                        ),
                    },
                    {
                        path: '/admin/payroll/run',
                        element: (
                            <ProtectedRoute
                                allowedRoles={['system_admin', 'center_admin']}
                            >
                                <AdminPayrollRunPage />
                            </ProtectedRoute>
                        ),
                    },
                    {
                        path: '/admin/payroll-runs/:runId',
                        element: (
                            <ProtectedRoute
                                allowedRoles={['system_admin', 'center_admin']}
                            >
                                <AdminPayrollRunDetailPage />
                            </ProtectedRoute>
                        ),
                    },
                    {
                        path: '/admin/payroll/:salaryId',
                        element: (
                            <ProtectedRoute
                                allowedRoles={[
                                    'system_admin',
                                    'center_admin',
                                    'office_admin',
                                ]}
                            >
                                <AdminSalaryDetailPage />
                            </ProtectedRoute>
                        ),
                    },
                    {
                        path: '/admin/adaptive-quiz/calibration',
                        element: (
                            <ProtectedRoute
                                allowedRoles={[
                                    'system_admin',
                                    'center_admin',
                                    'office_admin',
                                    'teacher',
                                    'ta',
                                ]}
                            >
                                <CalibrationDashboardPage />
                            </ProtectedRoute>
                        ),
                    },
                    {
                        path: '/admin/flashcards',
                        element: (
                            <ProtectedRoute
                                allowedRoles={['center_admin', 'system_admin']}
                            >
                                <DeckListPage />
                            </ProtectedRoute>
                        ),
                    },
                    {
                        path: '/admin/flashcards/:deckId',
                        element: (
                            <ProtectedRoute
                                allowedRoles={['center_admin', 'system_admin']}
                            >
                                <DeckDetailHubPage />
                            </ProtectedRoute>
                        ),
                    },
                    {
                        path: '/admin/tests',
                        element: (
                            <ProtectedRoute
                                allowedRoles={[
                                    'office_admin',
                                    'center_admin',
                                    'system_admin',
                                ]}
                            >
                                <TeacherTestManagementPage />
                            </ProtectedRoute>
                        ),
                    },
                    {
                        path: '/admin/tests/create',
                        element: (
                            <ProtectedRoute
                                allowedRoles={['center_admin', 'system_admin']}
                            >
                                <CreateTestPage />
                            </ProtectedRoute>
                        ),
                    },
                    {
                        path: '/admin/tests/:testId/view',
                        element: (
                            <ProtectedRoute
                                allowedRoles={[
                                    'office_admin',
                                    'center_admin',
                                    'system_admin',
                                ]}
                            >
                                <TestDetailPage />
                            </ProtectedRoute>
                        ),
                    },
                    {
                        path: '/admin/tests/:testId/edit',
                        element: (
                            <ProtectedRoute
                                allowedRoles={['center_admin', 'system_admin']}
                            >
                                <EditTestPage />
                            </ProtectedRoute>
                        ),
                    },
                    {
                        path: '/admin/grading',
                        element: (
                            <ProtectedRoute
                                allowedRoles={['center_admin', 'system_admin']}
                            >
                                <TeacherGradingQueuePage />
                            </ProtectedRoute>
                        ),
                    },
                ],
            },
            {
                path: '*',
                element: <ErrorFallbackView variant="not_found" />,
            },
        ],
    },
])
