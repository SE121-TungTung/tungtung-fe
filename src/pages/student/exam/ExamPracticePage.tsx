import { useState, useMemo, useCallback, useEffect } from 'react'
import s from './ExamPracticePage.module.css'

import TextType from '@/components/common/text/TextType'
import SegmentedControl, {
    type SegItem,
} from '@/components/common/menu/SegmentedControl'
import SkillCard from '@/components/common/card/SkillCard'
import type { SkillAccent } from '@/components/common/card/SkillIllustrations'
import ExamSectionHeader from '@/components/feature/exams/ExamSectionHeader'
import Pagination from '@/components/common/menu/Pagination'
import ExamListCard from './ExamListCard'

import { useSession } from '@/stores/session.store'
import { useUIStore } from '@/stores/ui.store'

import { testApi } from '@/lib/test'
import type { StudentTestListItem, TestListItem } from '@/types/test.types'
import { SkillArea } from '@/types/test.types'
import { ButtonPrimary } from '@/components/common/button/ButtonPrimary'
import ExamGrid from '@/components/feature/exams/ExamGrid'
import ButtonGhost from '@/components/common/button/ButtonGhost'
import { useNavigate, useSearchParams } from 'react-router-dom'
import { useDialog } from '@/hooks/useDialog'
import { Modal } from '@/components/core/Modal'
import { ExamSessionModal } from '@/components/feature/exams/shared/ExamSessionModal'
import {
    fetchActiveStudentExamSessions,
    resumeExamSession,
    type ActiveExamSession,
} from '@/lib/activeExamSession'

type ExamItem = TestListItem | StudentTestListItem

interface AttemptHistoryItem {
    id: string
    status?: string | null
    started_at?: string | null
    score?: number | null
}

interface SkillCardMeta {
    name: string
    eyebrow: string
    subtitle: string
    value: SkillArea
    accent: SkillAccent
}

const contentModeItems: SegItem[] = [
    {
        label: (
            <>
                <svg
                    width="14"
                    height="14"
                    viewBox="0 0 24 24"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="2"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    aria-hidden="true"
                >
                    <circle cx="12" cy="12" r="10" />
                    <polygon points="16.24 7.76 14.12 14.12 7.76 16.24 9.88 9.88 16.24 7.76" />
                </svg>
                <span>Theo Kỹ năng</span>
            </>
        ),
        value: 'skill',
    },
    {
        label: (
            <>
                <svg
                    width="14"
                    height="14"
                    viewBox="0 0 24 24"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="2"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    aria-hidden="true"
                >
                    <polygon points="12 2 2 7 12 12 22 7 12 2" />
                    <polyline points="2 17 12 22 22 17" />
                    <polyline points="2 12 12 17 22 12" />
                </svg>
                <span>Tất cả bài thi</span>
            </>
        ),
        value: 'all',
    },
]

const displayModeItems: SegItem[] = [
    {
        label: (
            <>
                <svg
                    width="14"
                    height="14"
                    viewBox="0 0 24 24"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="2"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    aria-hidden="true"
                >
                    <rect x="3" y="3" width="7" height="7" rx="1.5" />
                    <rect x="14" y="3" width="7" height="7" rx="1.5" />
                    <rect x="3" y="14" width="7" height="7" rx="1.5" />
                    <rect x="14" y="14" width="7" height="7" rx="1.5" />
                </svg>
                <span>Lưới</span>
            </>
        ),
        value: 'grid',
    },
    {
        label: (
            <>
                <svg
                    width="14"
                    height="14"
                    viewBox="0 0 24 24"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="2"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    aria-hidden="true"
                >
                    <line x1="8" y1="6" x2="21" y2="6" />
                    <line x1="8" y1="12" x2="21" y2="12" />
                    <line x1="8" y1="18" x2="21" y2="18" />
                    <line x1="3" y1="6" x2="3.01" y2="6" />
                    <line x1="3" y1="12" x2="3.01" y2="12" />
                    <line x1="3" y1="18" x2="3.01" y2="18" />
                </svg>
                <span>Danh sách</span>
            </>
        ),
        value: 'list',
    },
]

const SKILLS: SkillCardMeta[] = [
    {
        name: 'Listening',
        eyebrow: 'IELTS LISTENING',
        subtitle:
            'Luyện nghe 4 Part chuẩn Cambridge và chép chính tả Dictation.',
        value: SkillArea.LISTENING,
        accent: 'listening',
    },
    {
        name: 'Reading',
        eyebrow: 'IELTS READING',
        subtitle:
            'Đọc hiểu học thuật, rèn kỹ năng Skimming & nhận diện Paraphrase.',
        value: SkillArea.READING,
        accent: 'reading',
    },
    {
        name: 'Writing',
        eyebrow: 'IELTS WRITING',
        subtitle:
            'Luyện tập Task 1 & Task 2 kèm đánh giá chi tiết theo AI Rubric.',
        value: SkillArea.WRITING,
        accent: 'writing',
    },
    {
        name: 'Speaking',
        eyebrow: 'IELTS SPEAKING',
        subtitle: 'Phản xạ Part 1–3, ghi âm trả lời và phân tích phát âm IPA.',
        value: SkillArea.SPEAKING,
        accent: 'speaking',
    },
]

function extractExamArray(raw: unknown): ExamItem[] {
    if (Array.isArray(raw)) {
        return raw as ExamItem[]
    }
    if (raw && typeof raw === 'object') {
        const obj = raw as Record<string, unknown>
        if (Array.isArray(obj.data)) return obj.data as ExamItem[]
        if (Array.isArray(obj.tests)) return obj.tests as ExamItem[]
        if (Array.isArray(obj.items)) return obj.items as ExamItem[]
    }
    return []
}

function getExamSkill(exam: ExamItem): string | undefined {
    return (exam as { skill?: string }).skill?.toLowerCase()
}

export default function ExamPracticePage() {
    const sessionState = useSession()
    const userRole = sessionState?.user?.role || 'student'
    const theme = useUIStore((state) => state.theme)
    const uiMode = theme === 'dark' ? 'dark' : 'light'
    const examUserRole: 'student' | 'teacher' | 'admin' =
        userRole === 'teacher' || userRole === 'ta'
            ? 'teacher'
            : userRole === 'center_admin' ||
                userRole === 'system_admin' ||
                userRole === 'office_admin'
              ? 'admin'
              : 'student'

    const navigate = useNavigate()
    const [searchParams] = useSearchParams()
    const { alert } = useDialog()

    const [contentMode, setContentMode] = useState<'skill' | 'all'>('skill')
    const [displayMode, setDisplayMode] = useState<'grid' | 'list'>('grid')
    const [selectedSkill, setSelectedSkill] = useState<SkillArea | null>(() => {
        const paramSkill = searchParams.get('skill')?.toLowerCase()
        if (
            paramSkill === SkillArea.LISTENING ||
            paramSkill === SkillArea.READING ||
            paramSkill === SkillArea.WRITING ||
            paramSkill === SkillArea.SPEAKING
        ) {
            return paramSkill
        }
        return null
    })

    const [searchTerm, setSearchTerm] = useState('')
    const [currentPage, setCurrentPage] = useState(0)
    const [showGradientName, setShowGradientName] = useState(false)

    // API state
    const [tests, setTests] = useState<ExamItem[]>([])
    const [loading, setLoading] = useState(true)
    const [error, setError] = useState<string | null>(null)

    // History Modal state
    const [historyModalOpen, setHistoryModalOpen] = useState(false)
    const [historyTest, setHistoryTest] = useState<ExamItem | null>(null)
    const [historyAttempts, setHistoryAttempts] = useState<
        AttemptHistoryItem[]
    >([])
    const [loadingAttempts, setLoadingAttempts] = useState(false)

    // Active session resume / conflict modal state
    const [resumeConflict, setResumeConflict] = useState<{
        activeSession: ActiveExamSession
        targetExamId: string
        targetExamTitle: string
    } | null>(null)
    const [startingNewExam, setStartingNewExam] = useState(false)

    const formatDateTime = (dateStr?: string | null) => {
        if (!dateStr) return 'N/A'
        try {
            const d = new Date(dateStr)
            if (isNaN(d.getTime())) return 'N/A'
            return d.toLocaleString('vi-VN', {
                year: 'numeric',
                month: '2-digit',
                day: '2-digit',
                hour: '2-digit',
                minute: '2-digit',
            })
        } catch {
            return 'N/A'
        }
    }

    const handleHistoryClick = async (examId: string) => {
        const testItem = tests.find((t) => t.id === examId)
        if (!testItem) return

        setHistoryTest(testItem)
        setHistoryModalOpen(true)
        setLoadingAttempts(true)
        setHistoryAttempts([])
        try {
            const data = (await testApi.listMyAttempts(
                examId
            )) as AttemptHistoryItem[]
            const sortedData = [...(data || [])].sort(
                (a, b) =>
                    new Date(b.started_at || 0).getTime() -
                    new Date(a.started_at || 0).getTime()
            )
            setHistoryAttempts(sortedData)
        } catch (err: unknown) {
            const msg = err instanceof Error ? err.message : ''
            console.error('Failed to load my attempts:', err)
            alert('Không thể tải lịch sử làm bài: ' + msg)
        } finally {
            setLoadingAttempts(false)
        }
    }

    const loadTests = useCallback(async () => {
        setLoading(true)
        setError(null)
        try {
            const raw: unknown =
                userRole === 'student' || userRole === 'guest_student'
                    ? await testApi.listStudentTests({ limit: 100 })
                    : await testApi.listTests({ limit: 100 })
            setTests(extractExamArray(raw))
        } catch (err: unknown) {
            console.error('Failed to load tests:', err)
            const msg =
                err instanceof Error
                    ? err.message
                    : 'Không thể tải danh sách bài thi'
            setError(msg)
        } finally {
            setLoading(false)
        }
    }, [userRole])

    useEffect(() => {
        loadTests()
    }, [loadTests])

    const handleGreetingComplete = useCallback(() => {
        setShowGradientName(true)
    }, [])

    const handleSelectSkill = (skillValue: SkillArea) => {
        setSelectedSkill(skillValue)
        setSearchTerm('')
    }

    const handleBackFromList = () => {
        setSelectedSkill(null)
        setSearchTerm('')
    }

    const proceedStartExam = async (examId: string) => {
        setStartingNewExam(true)
        try {
            const attempt = await testApi.startAttempt(examId)
            localStorage.setItem(
                `attempt_${attempt.attemptId}`,
                JSON.stringify(attempt)
            )
            setResumeConflict(null)
            navigate(`/student/tests/${examId}/take/${attempt.attemptId}`)
        } catch (err: unknown) {
            console.error('Failed to start exam:', err)
            const msg =
                err instanceof Error ? err.message : 'Không thể bắt đầu bài thi'
            alert(msg)
        } finally {
            setStartingNewExam(false)
        }
    }

    const handleExamClick = async (examId: string) => {
        if (userRole === 'student' || userRole === 'guest_student') {
            try {
                const activeSessions = await fetchActiveStudentExamSessions()
                if (activeSessions.length > 0) {
                    const matching =
                        activeSessions.find(
                            (sess) =>
                                sess.kind === 'ielts_test' &&
                                sess.testId === examId
                        ) ?? activeSessions[0]
                    const targetTest = tests.find((t) => t.id === examId)
                    setResumeConflict({
                        activeSession: matching,
                        targetExamId: examId,
                        targetExamTitle:
                            targetTest?.title || 'bài kiểm tra mới này',
                    })
                    return
                }
            } catch {
                // Fall back to direct start if active-session lookup fails
            }

            await proceedStartExam(examId)
        } else {
            navigate(`/teacher/tests/${examId}/view`)
        }
    }

    const handleGradingClick = (examId: string) => {
        navigate(`/teacher/grading/${examId}`)
    }

    const skillCounts = useMemo(() => {
        const counts: Record<SkillArea, number> = {
            [SkillArea.LISTENING]: 0,
            [SkillArea.READING]: 0,
            [SkillArea.WRITING]: 0,
            [SkillArea.SPEAKING]: 0,
            [SkillArea.GRAMMAR]: 0,
            [SkillArea.VOCABULARY]: 0,
            [SkillArea.PRONUNCIATION]: 0,
        }
        for (const exam of tests) {
            const sk = getExamSkill(exam)
            if (
                sk === SkillArea.LISTENING ||
                sk === SkillArea.READING ||
                sk === SkillArea.WRITING ||
                sk === SkillArea.SPEAKING
            ) {
                counts[sk] += 1
            }
        }
        return counts
    }, [tests])

    const filteredExams = useMemo(() => {
        let examsToShow = tests

        if (contentMode === 'skill' && selectedSkill) {
            examsToShow = tests.filter(
                (test) => getExamSkill(test) === selectedSkill
            )
        }

        if (searchTerm.trim()) {
            const q = searchTerm.trim().toLowerCase()
            examsToShow = examsToShow.filter(
                (test) =>
                    test.title.toLowerCase().includes(q) ||
                    (test.description ?? '').toLowerCase().includes(q)
            )
        }

        return examsToShow
    }, [tests, searchTerm, selectedSkill, contentMode])

    const EXAMS_PER_PAGE = 6
    useEffect(() => {
        setCurrentPage(0)
    }, [selectedSkill, contentMode, searchTerm, displayMode])

    const totalPages = Math.ceil(filteredExams.length / EXAMS_PER_PAGE)
    const safePage = totalPages > 0 ? Math.min(currentPage, totalPages - 1) : 0
    const paginatedExams = useMemo(
        () =>
            filteredExams.slice(
                safePage * EXAMS_PER_PAGE,
                (safePage + 1) * EXAMS_PER_PAGE
            ),
        [filteredExams, safePage]
    )

    const renderLoadingSkeleton = () => {
        if (contentMode === 'skill' && selectedSkill === null) {
            return (
                <div
                    className={s.skillGrid}
                    aria-busy="true"
                    aria-label="Đang tải danh mục kỹ năng IELTS"
                >
                    {[0, 1, 2, 3].map((idx) => (
                        <div key={idx} className={s.skillSkeletonCard}>
                            <div className={s.skeletonCol}>
                                <div className={s.skeletonRow}>
                                    <span
                                        className={`${s.shimmerBar} ${s.shimmerEyebrow}`}
                                    />
                                    <span
                                        className={`${s.shimmerBar} ${s.shimmerPill}`}
                                    />
                                </div>
                                <span
                                    className={`${s.shimmerBar} ${s.shimmerTitle}`}
                                />
                                <span
                                    className={`${s.shimmerBar} ${s.shimmerDesc}`}
                                />
                                <span
                                    className={`${s.shimmerBar} ${s.shimmerDescShort}`}
                                />
                                <span
                                    className={`${s.shimmerBar} ${s.shimmerCta}`}
                                />
                            </div>
                            <div className={s.shimmerVisual} />
                        </div>
                    ))}
                </div>
            )
        }

        return (
            <div
                className={s.examSkeletonGrid}
                aria-busy="true"
                aria-label="Đang tải danh sách bài thi"
            >
                {[0, 1, 2, 3, 4, 5].map((idx) => (
                    <div key={idx} className={s.examSkeletonCard}>
                        <span
                            className={`${s.shimmerBar} ${s.shimmerEyebrow}`}
                        />
                        <span className={`${s.shimmerBar} ${s.shimmerTitle}`} />
                        <span className={`${s.shimmerBar} ${s.shimmerDesc}`} />
                        <span className={`${s.shimmerBar} ${s.shimmerCta}`} />
                    </div>
                ))}
            </div>
        )
    }

    const renderContent = () => {
        if (loading) {
            return renderLoadingSkeleton()
        }

        if (error) {
            return (
                <div className={s.examListContainer}>
                    <div className={s.errorState}>
                        <div className={s.errorIconWrap} aria-hidden="true">
                            <svg
                                width="22"
                                height="22"
                                viewBox="0 0 24 24"
                                fill="none"
                                stroke="currentColor"
                                strokeWidth="2"
                                strokeLinecap="round"
                                strokeLinejoin="round"
                            >
                                <circle cx="12" cy="12" r="10" />
                                <line x1="12" y1="8" x2="12" y2="12" />
                                <line x1="12" y1="16" x2="12.01" y2="16" />
                            </svg>
                        </div>
                        <p className={s.errorText}>{error}</p>
                        <ButtonPrimary onClick={loadTests}>
                            Thử lại
                        </ButtonPrimary>
                    </div>
                </div>
            )
        }

        if (contentMode === 'skill') {
            if (selectedSkill === null) {
                return (
                    <div className={s.skillGrid}>
                        {SKILLS.map((skill) => {
                            const count = skillCounts[skill.value]
                            return (
                                <SkillCard
                                    key={skill.value}
                                    skillName={skill.name}
                                    eyebrow={skill.eyebrow}
                                    subtitle={skill.subtitle}
                                    accent={skill.accent}
                                    countLabel={`${count} đề thi`}
                                    onClick={() =>
                                        handleSelectSkill(skill.value)
                                    }
                                />
                            )
                        })}
                    </div>
                )
            }

            const skillInfo = SKILLS.find(
                (item) => item.value === selectedSkill
            )
            const title = `Bài thi kỹ năng: ${skillInfo?.name || ''}`

            return (
                <div className={s.examSection}>
                    <ExamSectionHeader
                        title={title}
                        subtitle={skillInfo?.subtitle}
                        accent={skillInfo?.accent}
                        count={filteredExams.length}
                        onBackClick={handleBackFromList}
                    />
                    {displayMode === 'grid' ? (
                        <ExamGrid
                            exams={paginatedExams}
                            onExamClick={handleExamClick}
                            onHistoryClick={handleHistoryClick}
                            onGradingClick={
                                userRole === 'teacher'
                                    ? handleGradingClick
                                    : undefined
                            }
                            userRole={examUserRole}
                            searchQuery={searchTerm}
                            onClearSearch={() => setSearchTerm('')}
                        />
                    ) : (
                        <ExamListCard
                            hideHeader
                            title={title}
                            exams={paginatedExams}
                            onExamClick={handleExamClick}
                            onHistoryClick={handleHistoryClick}
                            onGradingClick={
                                userRole === 'teacher'
                                    ? handleGradingClick
                                    : undefined
                            }
                            isLoading={false}
                            viewMode="list"
                            userRole={examUserRole}
                            searchQuery={searchTerm}
                            onClearSearch={() => setSearchTerm('')}
                        />
                    )}
                    <Pagination
                        currentPage={safePage}
                        totalPages={totalPages}
                        onPageChange={setCurrentPage}
                    />
                </div>
            )
        }

        return (
            <div className={s.examSection}>
                <ExamSectionHeader
                    title="Tất cả bài thi"
                    subtitle="Tổng hợp đầy đủ các bộ đề Listening, Reading, Writing và Speaking chuẩn IELTS."
                    accent="reading"
                    count={filteredExams.length}
                />
                {displayMode === 'grid' ? (
                    <ExamGrid
                        exams={paginatedExams}
                        onExamClick={handleExamClick}
                        onHistoryClick={handleHistoryClick}
                        onGradingClick={
                            userRole === 'teacher'
                                ? handleGradingClick
                                : undefined
                        }
                        userRole={examUserRole}
                        searchQuery={searchTerm}
                        onClearSearch={() => setSearchTerm('')}
                    />
                ) : (
                    <ExamListCard
                        hideHeader
                        title="Tất cả bài thi"
                        exams={paginatedExams}
                        onExamClick={handleExamClick}
                        onHistoryClick={handleHistoryClick}
                        onGradingClick={
                            userRole === 'teacher'
                                ? handleGradingClick
                                : undefined
                        }
                        isLoading={false}
                        viewMode="list"
                        userRole={examUserRole}
                        searchQuery={searchTerm}
                        onClearSearch={() => setSearchTerm('')}
                    />
                )}
                <Pagination
                    currentPage={safePage}
                    totalPages={totalPages}
                    onPageChange={setCurrentPage}
                />
            </div>
        )
    }

    return (
        <div className={s.pageWrapperWithoutHeader}>
            <main className={s.mainContent}>
                <h1 className={s.pageTitle}>
                    <TextType
                        text="Luyện thi "
                        typingSpeed={50}
                        loop={false}
                        showCursor={!showGradientName}
                        onSentenceComplete={handleGreetingComplete}
                    />
                    {showGradientName && (
                        <TextType
                            as="span"
                            className={s.gradientText}
                            text="IELTS"
                            typingSpeed={70}
                            loop={false}
                        />
                    )}
                </h1>

                <div className={s.controlsBar}>
                    {selectedSkill !== null || contentMode === 'all' ? (
                        <div className={s.searchWrapper} role="search">
                            <div className={s.searchBox}>
                                <svg
                                    width="16"
                                    height="16"
                                    viewBox="0 0 24 24"
                                    fill="none"
                                    stroke="currentColor"
                                    strokeWidth="2"
                                    strokeLinecap="round"
                                    strokeLinejoin="round"
                                    className={s.searchIconSvg}
                                    aria-hidden="true"
                                >
                                    <circle cx="11" cy="11" r="8" />
                                    <line
                                        x1="21"
                                        y1="21"
                                        x2="16.65"
                                        y2="16.65"
                                    />
                                </svg>
                                <input
                                    type="search"
                                    className={s.searchInput}
                                    placeholder="Tìm kiếm tên đề thi, chủ đề..."
                                    value={searchTerm}
                                    onChange={(e) =>
                                        setSearchTerm(e.target.value)
                                    }
                                    aria-label="Tìm kiếm bài thi"
                                />
                                {searchTerm.trim().length > 0 && (
                                    <div className={s.searchTrailing}>
                                        <span className={s.searchCountChip}>
                                            {filteredExams.length} kết quả
                                        </span>
                                        <button
                                            type="button"
                                            className={s.searchClearBtn}
                                            onClick={() => setSearchTerm('')}
                                            aria-label="Xóa từ khóa tìm kiếm"
                                        >
                                            <svg
                                                width="14"
                                                height="14"
                                                viewBox="0 0 24 24"
                                                fill="none"
                                                stroke="currentColor"
                                                strokeWidth="2.1"
                                                strokeLinecap="round"
                                                strokeLinejoin="round"
                                                aria-hidden="true"
                                            >
                                                <line
                                                    x1="18"
                                                    y1="6"
                                                    x2="6"
                                                    y2="18"
                                                />
                                                <line
                                                    x1="6"
                                                    y1="6"
                                                    x2="18"
                                                    y2="18"
                                                />
                                            </svg>
                                        </button>
                                    </div>
                                )}
                            </div>
                        </div>
                    ) : (
                        <div className={s.toolbarHint}>
                            <svg
                                width="16"
                                height="16"
                                viewBox="0 0 24 24"
                                fill="none"
                                stroke="currentColor"
                                strokeWidth="2"
                                strokeLinecap="round"
                                strokeLinejoin="round"
                                className={s.toolbarHintIcon}
                                aria-hidden="true"
                            >
                                <circle cx="12" cy="12" r="10" />
                                <polygon points="16.24 7.76 14.12 14.12 7.76 16.24 9.88 9.88 16.24 7.76" />
                            </svg>
                            <span>
                                Chọn kỹ năng để luyện tập chuyên sâu hoặc duyệt
                                toàn bộ kho đề
                            </span>
                            {!loading && (
                                <span className={s.totalCountChip}>
                                    {tests.length} đề thi
                                </span>
                            )}
                        </div>
                    )}

                    <div className={s.viewControls}>
                        <SegmentedControl
                            items={contentModeItems}
                            value={contentMode}
                            onChange={(value) => {
                                setContentMode(value as 'skill' | 'all')
                                setSelectedSkill(null)
                                setSearchTerm('')
                            }}
                            variant="glass"
                            mode={uiMode}
                            size="md"
                            aria-label="Chế độ phân loại đề thi"
                        />

                        {(selectedSkill !== null || contentMode === 'all') && (
                            <SegmentedControl
                                items={displayModeItems}
                                value={displayMode}
                                onChange={(value) =>
                                    setDisplayMode(value as 'grid' | 'list')
                                }
                                variant="glass"
                                mode={uiMode}
                                size="md"
                                aria-label="Chế độ hiển thị danh sách"
                            />
                        )}
                    </div>
                </div>

                <div className={s.contentArea}>{renderContent()}</div>
            </main>

            <Modal
                isOpen={historyModalOpen}
                onClose={() => setHistoryModalOpen(false)}
                title={`Lịch sử làm bài: ${historyTest?.title || ''}`}
            >
                {loadingAttempts ? (
                    <div className={s.modalLoading}>
                        Đang tải lịch sử làm bài...
                    </div>
                ) : historyAttempts.length === 0 ? (
                    <div className={s.modalEmpty}>
                        Bạn chưa thực hiện lượt làm bài nào cho bài thi này.
                    </div>
                ) : (
                    <div className={s.attemptsList}>
                        {historyAttempts.map((attempt, index) => {
                            const status = (attempt.status || '').toLowerCase()
                            const isGraded = status === 'graded'
                            const isInProgress = status === 'in_progress'
                            const isSubmitted = status === 'submitted'

                            return (
                                <div key={attempt.id} className={s.attemptItem}>
                                    <div className={s.attemptInfo}>
                                        <span className={s.attemptIndex}>
                                            Lần {historyAttempts.length - index}
                                        </span>
                                        <span className={s.attemptTime}>
                                            Bắt đầu:{' '}
                                            {formatDateTime(attempt.started_at)}
                                        </span>
                                    </div>
                                    <div className={s.attemptStatus}>
                                        {isGraded && (
                                            <span
                                                className={`${s.badge} ${s.badgeGraded}`}
                                            >
                                                Đã chấm
                                            </span>
                                        )}
                                        {isInProgress && (
                                            <span
                                                className={`${s.badge} ${s.badgeInProgress}`}
                                            >
                                                Đang làm
                                            </span>
                                        )}
                                        {isSubmitted && (
                                            <span
                                                className={`${s.badge} ${s.badgeSubmitted}`}
                                            >
                                                Đã nộp
                                            </span>
                                        )}
                                    </div>
                                    <div className={s.attemptScore}>
                                        {isGraded ? (
                                            <span className={s.scoreVal}>
                                                {attempt.score !== null &&
                                                attempt.score !== undefined
                                                    ? attempt.score.toFixed(1)
                                                    : '0.0'}
                                            </span>
                                        ) : (
                                            <span className={s.scorePending}>
                                                --
                                            </span>
                                        )}
                                    </div>
                                    <div className={s.attemptAction}>
                                        {isInProgress ? (
                                            <ButtonPrimary
                                                size="sm"
                                                onClick={() => {
                                                    setHistoryModalOpen(false)
                                                    navigate(
                                                        `/student/tests/${historyTest?.id}/take/${attempt.id}`
                                                    )
                                                }}
                                            >
                                                Làm tiếp
                                            </ButtonPrimary>
                                        ) : (
                                            <ButtonGhost
                                                size="sm"
                                                mode={uiMode}
                                                onClick={() => {
                                                    setHistoryModalOpen(false)
                                                    navigate(
                                                        `/student/tests/results/${attempt.id}`
                                                    )
                                                }}
                                            >
                                                Xem kết quả
                                            </ButtonGhost>
                                        )}
                                    </div>
                                </div>
                            )
                        })}
                    </div>
                )}
            </Modal>

            <ExamSessionModal
                isOpen={resumeConflict !== null}
                tone="brand"
                badgeText="Phiên làm bài đang diễn ra"
                title={
                    resumeConflict &&
                    resumeConflict.activeSession.kind === 'ielts_test' &&
                    resumeConflict.activeSession.testId ===
                        resumeConflict.targetExamId
                        ? 'Tiếp tục phiên làm bài đang dở?'
                        : 'Bạn đang có bài kiểm tra chưa hoàn thành'
                }
                primaryLabel={
                    resumeConflict &&
                    resumeConflict.activeSession.kind === 'ielts_test' &&
                    resumeConflict.activeSession.testId ===
                        resumeConflict.targetExamId
                        ? 'Tiếp tục làm bài'
                        : 'Làm tiếp bài đang dở'
                }
                onPrimary={() => {
                    if (!resumeConflict) return
                    const target = resumeConflict.activeSession
                    setResumeConflict(null)
                    resumeExamSession(target, navigate)
                }}
                secondaryLabel={
                    resumeConflict &&
                    !(
                        resumeConflict.activeSession.kind === 'ielts_test' &&
                        resumeConflict.activeSession.testId ===
                            resumeConflict.targetExamId
                    )
                        ? 'Bắt đầu đề mới này'
                        : 'Đóng'
                }
                secondaryDisabled={startingNewExam}
                onSecondary={() => {
                    if (!resumeConflict) return
                    const isSameTest =
                        resumeConflict.activeSession.kind === 'ielts_test' &&
                        resumeConflict.activeSession.testId ===
                            resumeConflict.targetExamId
                    if (isSameTest) {
                        setResumeConflict(null)
                    } else {
                        void proceedStartExam(resumeConflict.targetExamId)
                    }
                }}
                tertiaryLabel={
                    resumeConflict &&
                    !(
                        resumeConflict.activeSession.kind === 'ielts_test' &&
                        resumeConflict.activeSession.testId ===
                            resumeConflict.targetExamId
                    )
                        ? 'Hủy'
                        : undefined
                }
                onTertiary={() => setResumeConflict(null)}
                onDismiss={() => setResumeConflict(null)}
            >
                {resumeConflict && (
                    <p>
                        {resumeConflict.activeSession.kind === 'ielts_test' &&
                        resumeConflict.activeSession.testId ===
                            resumeConflict.targetExamId ? (
                            <>
                                Bạn đang có lượt làm dở cho{' '}
                                <strong>
                                    {resumeConflict.activeSession.title}
                                </strong>{' '}
                                ({resumeConflict.activeSession.progressLabel}).
                                Bạn có muốn vào làm tiếp ngay không?
                            </>
                        ) : (
                            <>
                                Bạn đang làm dở{' '}
                                <strong>
                                    {resumeConflict.activeSession.title}
                                </strong>{' '}
                                ({resumeConflict.activeSession.progressLabel}).
                                Bạn muốn quay lại làm tiếp bài đang dở hay bắt
                                đầu{' '}
                                <strong>
                                    {resumeConflict.targetExamTitle}
                                </strong>
                                ?
                            </>
                        )}
                    </p>
                )}
            </ExamSessionModal>
        </div>
    )
}
