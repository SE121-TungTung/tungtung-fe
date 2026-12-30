import { createBrowserRouter, Navigate, Outlet } from 'react-router-dom'
import { lazy, Suspense } from 'react'
import { ProtectedRoute } from './ProtectedRoute'
import { MainLayout } from './layouts/MainLayout'
import FirstLoginGuard from '@/components/feature/auth/FirstLoginGuard'
import LoadingPage from '@/components/core/LoadingPage'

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
const LoginPage = lazy(() =>
    import('@/pages/auth/Login').then((m) => ({ default: m.LoginPage }))
)
const RegisterPage = lazy(() =>
    import('@/pages/auth/RegisterPage').then((m) => ({
        default: m.RegisterPage,
    }))
)
const AuthCallbackPage = lazy(() =>
    import('@/pages/auth/AuthCallbackPage').then((m) => ({
        default: m.AuthCallbackPage,
    }))
)
const ForgotPasswordPage = lazy(() =>
    import('@/pages/auth/ForgotPassword').then((m) => ({
        default: m.ForgotPasswordPage,
    }))
)
const ResetPasswordPage = lazy(() =>
    import('@/pages/auth/ResetPassword').then((m) => ({
        default: m.ResetPasswordPage,
    }))
)
const OtpPage = lazy(() => import('@/pages/auth/OtpPage'))
const LogoutPage = lazy(() => import('@/pages/auth/Logout'))

// Core / Common Pages
const GeneralDashboard = lazy(() => import('@/pages/Dashboard'))
const ComingSoon = lazy(() => import('@/components/core/ComingSoon'))
const NotificationPage = lazy(
    () => import('@/pages/notifications/NotificationPage')
)
const ProfilePage = lazy(() => import('@/pages/profile/ProfilePage'))
const SettingsPage = lazy(() => import('@/pages/settings/SettingsPage'))
const MessagesPage = lazy(() => import('@/pages/messages/MessagesPage'))
const WalletPage = lazy(() => import('@/pages/finance/WalletPage'))

// Student Pages
const ClassPage = lazy(() => import('@/pages/student/class/Class'))
const RoadmapPage = lazy(() => import('@/pages/student/roadmap/RoadmapPage'))
const DeckListPage = lazy(
    () => import('@/pages/student/flashcards/DeckListPage')
)
const DeckDetailHubPage = lazy(
    () => import('@/pages/student/flashcards/DeckDetailHubPage')
)
const FlashcardModePage = lazy(
    () => import('@/pages/student/flashcards/FlashcardModePage')
)
const FlipCardStudyPage = lazy(
    () => import('@/pages/student/flashcards/FlipCardStudyPage')
)
const DeckStatsPage = lazy(
    () => import('@/pages/student/flashcards/DeckStatsPage')
)
const CustomDeckStudyPage = lazy(
    () => import('@/pages/student/flashcards/CustomDeckStudyPage')
)
const StudentMistakesPage = lazy(
    () => import('@/pages/student/mistakes/StudentMistakesPage')
)
const ExamPracticePage = lazy(
    () => import('@/pages/student/exam/ExamPracticePage')
)
const StudentTestDetailPage = lazy(
    () => import('@/pages/student/exam/StudentTestDetailPage')
)
const TestResultPage = lazy(() => import('@/pages/student/exam/TestResultPage'))
const TestDetailPage = lazy(() => import('@/pages/student/exam/TestDetailPage'))
const CreateTestPage = lazy(() => import('@/pages/student/exam/CreateTestPage'))
const EditTestPage = lazy(() => import('@/pages/student/exam/EditTestPage'))
const TestTakerWrapper = lazy(
    () => import('@/pages/student/exam/do/TestTakerWrapper')
)
const StudentInvoicePage = lazy(
    () => import('@/pages/student/finance/StudentInvoicePage')
)
const PaymentCallbackPage = lazy(
    () => import('@/pages/student/finance/PaymentCallbackPage')
)
const PronunciationPracticePage = lazy(
    () => import('@/pages/student/pronunciation/PronunciationPracticePage')
)
const PronunciationHistoryPage = lazy(
    () => import('@/pages/student/pronunciation/PronunciationHistoryPage')
)
const PronunciationAssessmentPage = lazy(
    () => import('@/pages/student/pronunciation/PronunciationAssessmentPage')
)
const AdaptiveQuizPage = lazy(
    () => import('@/pages/student/adaptive-quiz/AdaptiveQuizPage')
)
const AdaptiveQuizRoomPage = lazy(
    () => import('@/pages/student/adaptive-quiz/AdaptiveQuizRoomPage')
)
const AdaptiveQuizResultPage = lazy(
    () => import('@/pages/student/adaptive-quiz/AdaptiveQuizResultPage')
)
const PlacementTestPage = lazy(
    () => import('@/pages/student/placement-test/PlacementTestPage')
)

// Teacher Pages
const TeacherClassPage = lazy(
    () => import('@/pages/teacher/classes/TeacherClassPage')
)
const TeacherClassDetailPage = lazy(
    () => import('@/pages/teacher/classes/TeacherClassDetailPage')
)
const TeacherSchedulePage = lazy(
    () => import('@/pages/teacher/schedule/TeacherSchedulePage')
)
const TeacherGradingPage = lazy(
    () => import('@/pages/teacher/grading/TeacherGradingPage')
)
const TeacherGradingQueuePage = lazy(
    () => import('@/pages/teacher/grading/TeacherGradingQueuePage')
)
const TeacherTestManagementPage = lazy(
    () => import('@/pages/teacher/tests/TeacherTestManagementPage')
)
const GradeAttemptPage = lazy(
    () => import('@/pages/teacher/grading/GradeAttemptPage')
)
const TeacherKpiDashboard = lazy(
    () => import('@/pages/teacher/kpi/TeacherKpiDashboard')
)
const TeacherSalaryHistoryPage = lazy(
    () => import('@/pages/teacher/salary/TeacherSalaryHistoryPage')
)
const TeacherSalaryDetailPage = lazy(
    () => import('@/pages/teacher/salary/TeacherSalaryDetailPage')
)

// Admin Pages
const UserManagementPage = lazy(() =>
    import('@/pages/admin/users/UserManagementPage').then((m) => ({
        default: m.UserManagementPage,
    }))
)
const RoomManagementPage = lazy(
    () => import('@/pages/admin/rooms/RoomManagementPage')
)
const CourseManagementPage = lazy(
    () => import('@/pages/admin/courses/CourseManagementPage')
)
const ClassManagementPage = lazy(
    () => import('@/pages/admin/classes/ClassManagementPage')
)
const ScheduleManagementPage = lazy(
    () => import('@/pages/admin/schedule/ScheduleManagementPage')
)
const ScheduleRunsPage = lazy(
    () => import('@/pages/admin/schedule/ScheduleRunsPage')
)
const ScheduleConfigPage = lazy(
    () => import('@/pages/admin/schedule/ScheduleConfigPage')
)
const ScheduleRunCreatePage = lazy(
    () => import('@/pages/admin/schedule/ScheduleRunCreatePage')
)
const ScheduleGeneratorPage = lazy(
    () => import('@/pages/admin/schedule/ScheduleGeneratorPage')
)
const GASchedulePage = lazy(
    () => import('@/pages/admin/schedule/GASchedulePage')
)
const AuditLogPage = lazy(() => import('@/pages/admin/audit/AuditLogPage'))
const SystemConfigPage = lazy(
    () => import('@/pages/admin/system/SystemConfigPage')
)
const StreakConfigPage = lazy(
    () => import('@/pages/admin/system/StreakConfigPage')
)
const ChatbotUploadPage = lazy(
    () => import('@/pages/admin/system/ChatbotUploadPage')
)
const SystemHealthPage = lazy(
    () => import('@/pages/admin/system/SystemHealthPage')
)
const RbacMatrixPage = lazy(() => import('@/pages/admin/system/RbacMatrixPage'))
const AdminInvoicePage = lazy(
    () => import('@/pages/admin/finance/AdminInvoicePage')
)
const AdminFinanceReportPage = lazy(
    () => import('@/pages/admin/finance/AdminFinanceReportPage')
)
const AdminAnalyticsPage = lazy(
    () => import('@/pages/admin/analytics/AdminAnalyticsPage')
)
const AdminLeadsPage = lazy(() =>
    import('@/pages/admin/leads/AdminLeadsPage').then((m) => ({
        default: m.AdminLeadsPage,
    }))
)
const AdminKpiOverviewPage = lazy(
    () => import('@/pages/admin/kpi/AdminKpiOverviewPage')
)
const AdminKpiCalculationPage = lazy(
    () => import('@/pages/admin/kpi/AdminKpiCalculationPage')
)
const AdminKpiRecordDetailPage = lazy(
    () => import('@/pages/admin/kpi/AdminKpiRecordDetailPage')
)
const AdminKpiTemplatePage = lazy(
    () => import('@/pages/admin/kpi/AdminKpiTemplatePage')
)
const AdminSupportCalcPage = lazy(
    () => import('@/pages/admin/kpi/AdminSupportCalcPage')
)
const AdminKpiDisputesPage = lazy(
    () => import('@/pages/admin/kpi/AdminKpiDisputesPage')
)
const AdminPayrollListPage = lazy(
    () => import('@/pages/admin/salary/AdminPayrollListPage')
)
const AdminPayrollRunPage = lazy(
    () => import('@/pages/admin/salary/AdminPayrollRunPage')
)
const AdminPayrollRunDetailPage = lazy(
    () => import('@/pages/admin/salary/AdminPayrollRunDetailPage')
)
const AdminSalaryDetailPage = lazy(
    () => import('@/pages/admin/salary/AdminSalaryDetailPage')
)
const AdminOperationsPage = lazy(
    () => import('@/pages/admin/operations/AdminOperationsPage')
)
const CalibrationDashboardPage = lazy(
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
                            <ProtectedRoute allowedRoles={['student']}>
                                <StudentInvoicePage />
                            </ProtectedRoute>
                        ),
                    },
                    {
                        path: '/student/finance/callback',
                        element: (
                            <ProtectedRoute allowedRoles={['student']}>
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
                ],
            },
        ],
    },
])
