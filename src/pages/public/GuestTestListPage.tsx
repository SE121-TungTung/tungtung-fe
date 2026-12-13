import { useState, useMemo, useCallback, useEffect } from 'react'
import s from '../student/exam/ExamPracticePage.module.css'

import TextType from '@/components/common/text/TextType'
import SegmentedControl, {
    type SegItem,
} from '@/components/common/menu/SegmentedControl'
import SkillCard from '@/components/common/card/SkillCard'
import type { SkillAccent } from '@/components/common/card/SkillIllustrations'
import ExamSectionHeader from '@/components/feature/exams/ExamSectionHeader'
import Pagination from '@/components/common/menu/Pagination'
import ExamListCard from '../student/exam/ExamListCard'

import { useGuestSession } from '@/stores/guestSession.store'
import { useUIStore } from '@/stores/ui.store'

import { testApi } from '@/lib/test'
import type { StudentTestListItem, TestListItem } from '@/types/test.types'
import { SkillArea } from '@/types/test.types'
import { ButtonPrimary } from '@/components/common/button/ButtonPrimary'
import ButtonGhost from '@/components/common/button/ButtonGhost'
import ExamGrid from '@/components/feature/exams/ExamGrid'
import { useNavigate } from 'react-router-dom'
import { useDialog } from '@/hooks/useDialog'
import { ExamSessionModal } from '@/components/feature/exams/shared/ExamSessionModal'
import {
    dismissEntryPrompt,
    getGuestActiveAttempt,
    isEntryPromptDismissed,
    resumeExamSession,
    saveGuestActiveAttempt,
    type ActiveExamSession,
} from '@/lib/activeExamSession'
import PublicHeader from './PublicHeader'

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

const skills: {
    name: string
    eyebrow: string
    subtitle: string
    value: SkillArea
    accent: SkillAccent
}[] = [
    {
        name: 'Nghe — Listening',
        eyebrow: 'IELTS LISTENING',
        subtitle:
            'Luyện nghe 4 Part chuẩn Cambridge và chép chính tả Dictation.',
        value: SkillArea.LISTENING,
        accent: 'listening',
    },
    {
        name: 'Đọc — Reading',
        eyebrow: 'IELTS READING',
        subtitle:
            'Đọc hiểu học thuật, rèn kỹ năng Skimming & nhận diện Paraphrase.',
        value: SkillArea.READING,
        accent: 'reading',
    },
    {
        name: 'Viết — Writing',
        eyebrow: 'IELTS WRITING',
        subtitle:
            'Luyện tập Task 1 & Task 2 kèm đánh giá chi tiết theo AI Rubric.',
        value: SkillArea.WRITING,
        accent: 'writing',
    },
    {
        name: 'Nói — Speaking',
        eyebrow: 'IELTS SPEAKING',
        subtitle: 'Phản xạ Part 1–3, ghi âm trả lời và phân tích phát âm IPA.',
        value: SkillArea.SPEAKING,
        accent: 'speaking',
    },
]

export default function GuestTestListPage() {
    const { getGuestSessionId } = useGuestSession()
    const theme = useUIStore((state) => state.theme)
    const openGuestProfile = useUIStore((state) => state.openGuestProfile)
    const uiMode = theme === 'dark' ? 'dark' : 'light'
    const navigate = useNavigate()
    const { alert } = useDialog()

    const [contentMode, setContentMode] = useState<'skill' | 'all'>('skill')
    const [displayMode, setDisplayMode] = useState<'grid' | 'list'>('grid')
    const [selectedSkill, setSelectedSkill] = useState<SkillArea | null>(null)

    const [searchTerm, setSearchTerm] = useState('')
    const [currentPage, setCurrentPage] = useState(0)
    const [showGradientName, setShowGradientName] = useState(false)

    // API state
    const [tests, setTests] = useState<TestListItem[] | StudentTestListItem[]>(
        []
    )
    const [loading, setLoading] = useState(false)
    const [error, setError] = useState<string | null>(null)
    const [entryActiveGuestSession, setEntryActiveGuestSession] =
        useState<ActiveExamSession | null>(null)
    const [guestConflict, setGuestConflict] = useState<{
        activeSession: ActiveExamSession
        targetExamId: string
        targetExamTitle: string
    } | null>(null)
    const [speakingAuthNotice, setSpeakingAuthNotice] = useState<string | null>(
        null
    )
    const [startingGuestExam, setStartingGuestExam] = useState(false)

    const loadTests = async () => {
        setLoading(true)
        setError(null)
        try {
            const data = await testApi.listPublicTests({
                limit: 100,
            })
            if (Array.isArray(data)) {
                setTests(data)
            } else if (data && Array.isArray(data.tests)) {
                setTests(data.tests)
            } else {
                console.warn('Unexpected API response structure:', data)
                setTests([])
            }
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
    }

    useEffect(() => {
        loadTests()
        const existingGuest = getGuestActiveAttempt()
        if (existingGuest && !isEntryPromptDismissed(existingGuest.id)) {
            setEntryActiveGuestSession(existingGuest)
        }
    }, [])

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

    const proceedStartGuestExam = async (examId: string) => {
        setStartingGuestExam(true)
        try {
            const guestSessionId = getGuestSessionId()
            const attempt = await testApi.startGuestAttempt(
                examId,
                guestSessionId
            )
            const targetTest = tests.find((t) => t.id === examId)
            const timeLimitMinutes = targetTest?.durationMinutes ?? null
            saveGuestActiveAttempt({
                attemptId: attempt.attemptId,
                testId: examId,
                title: targetTest?.title || 'Bài kiểm tra thử IELTS',
                startedAt: attempt.startedAt,
                timeLimitMinutes,
            })
            setGuestConflict(null)
            navigate(`/public/tests/${examId}/take/${attempt.attemptId}`)
        } catch (err: unknown) {
            console.error('Failed to start exam:', err)
            const msg =
                err instanceof Error ? err.message : 'Không thể bắt đầu bài thi'
            alert(msg)
        } finally {
            setStartingGuestExam(false)
        }
    }

    const handleExamClick = async (examId: string) => {
        const targetTest = tests.find((t) => t.id === examId)
        if (
            targetTest &&
            'skill' in targetTest &&
            targetTest.skill === SkillArea.SPEAKING
        ) {
            setSpeakingAuthNotice(targetTest.title)
            return
        }

        const activeGuest = getGuestActiveAttempt()
        if (activeGuest) {
            setGuestConflict({
                activeSession: activeGuest,
                targetExamId: examId,
                targetExamTitle:
                    targetTest?.title || 'bài kiểm tra thử mới này',
            })
            return
        }

        await proceedStartGuestExam(examId)
    }

    const filteredExams = useMemo(() => {
        let examsToShow = tests

        if (contentMode === 'skill' && selectedSkill) {
            examsToShow = tests.filter((test) => {
                if ('skill' in test) {
                    return test.skill === selectedSkill
                }
                return false
            })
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

    const renderContent = () => {
        if (loading) {
            return (
                <div className={s.skillGrid} aria-busy="true">
                    {[0, 1, 2, 3].map((idx) => (
                        <div key={idx} className={s.skillSkeletonCard}>
                            <div className={s.skeletonCol}>
                                <span
                                    className={`${s.shimmerBar} ${s.shimmerEyebrow}`}
                                />
                                <span
                                    className={`${s.shimmerBar} ${s.shimmerTitle}`}
                                />
                                <span
                                    className={`${s.shimmerBar} ${s.shimmerDesc}`}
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

        if (error) {
            return (
                <div className={s.examListContainer}>
                    <div className={s.errorState}>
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
                        {skills.map((skill) => {
                            const count = tests.filter(
                                (t) =>
                                    (t as { skill?: string }).skill ===
                                    skill.value
                            ).length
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

            const skillInfo = skills.find(
                (skill) => skill.value === selectedSkill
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
                            userRole="student"
                            searchQuery={searchTerm}
                            onClearSearch={() => setSearchTerm('')}
                        />
                    ) : (
                        <ExamListCard
                            hideHeader
                            title={title}
                            exams={paginatedExams}
                            onExamClick={handleExamClick}
                            isLoading={false}
                            viewMode="list"
                            userRole="student"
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
                        userRole="student"
                        searchQuery={searchTerm}
                        onClearSearch={() => setSearchTerm('')}
                    />
                ) : (
                    <ExamListCard
                        hideHeader
                        title="Tất cả bài thi"
                        exams={paginatedExams}
                        onExamClick={handleExamClick}
                        isLoading={false}
                        viewMode="list"
                        userRole="student"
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
        <>
            <PublicHeader />
            <div
                className={`${s.pageWrapperWithoutHeader} ${s.publicPageShell}`}
            >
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
                                                onClick={() =>
                                                    setSearchTerm('')
                                                }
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
                                    Chọn kỹ năng để luyện tập chuyên sâu hoặc
                                    duyệt toàn bộ kho đề
                                </span>
                                {!loading && (
                                    <span className={s.totalCountChip}>
                                        {tests.length} đề thi
                                    </span>
                                )}
                            </div>
                        )}

                        <div className={s.viewControls}>
                            <ButtonGhost
                                mode={uiMode}
                                size="sm"
                                onClick={openGuestProfile}
                            >
                                Lịch sử bài thi &amp; Hạn mức
                            </ButtonGhost>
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

                            {(selectedSkill !== null ||
                                contentMode === 'all') && (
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
            </div>

            <ExamSessionModal
                isOpen={
                    entryActiveGuestSession !== null && guestConflict === null
                }
                tone="brand"
                badgeText="Phiên làm bài chưa hoàn thành"
                title="Bạn đang có bài thi thử làm dở"
                primaryLabel="Tiếp tục làm bài"
                onPrimary={() => {
                    if (!entryActiveGuestSession) return
                    const target = entryActiveGuestSession
                    setEntryActiveGuestSession(null)
                    resumeExamSession(target, navigate)
                }}
                secondaryLabel="Để sau"
                onSecondary={() => {
                    if (entryActiveGuestSession) {
                        dismissEntryPrompt(entryActiveGuestSession.id)
                    }
                    setEntryActiveGuestSession(null)
                }}
                onDismiss={() => {
                    if (entryActiveGuestSession) {
                        dismissEntryPrompt(entryActiveGuestSession.id)
                    }
                    setEntryActiveGuestSession(null)
                }}
            >
                {entryActiveGuestSession && (
                    <p>
                        Bạn đang làm dở{' '}
                        <strong>{entryActiveGuestSession.title}</strong> (
                        {entryActiveGuestSession.progressLabel}). Bạn có muốn
                        quay lại làm tiếp ngay không?
                    </p>
                )}
            </ExamSessionModal>

            <ExamSessionModal
                isOpen={speakingAuthNotice !== null}
                tone="brand"
                badgeText="Yêu cầu tài khoản miễn phí"
                title="Bài thi Speaking cần tài khoản trải nghiệm"
                primaryLabel="Đăng ký miễn phí"
                onPrimary={() => {
                    setSpeakingAuthNotice(null)
                    navigate(
                        `/register?redirect=${encodeURIComponent('/student/tests')}`
                    )
                }}
                secondaryLabel="Chọn kỹ năng khác"
                onSecondary={() => setSpeakingAuthNotice(null)}
                onDismiss={() => setSpeakingAuthNotice(null)}
            >
                <p>
                    Đề thi <strong>{speakingAuthNotice}</strong> sử dụng tính
                    năng ghi âm và lưu trữ tệp âm thanh Speaking AI. Vui lòng
                    đăng nhập hoặc hoàn thành một bài thi Đọc / Nghe / Viết để
                    mở khóa tài khoản trải nghiệm miễn phí.
                </p>
            </ExamSessionModal>

            <ExamSessionModal
                isOpen={guestConflict !== null}
                tone="brand"
                badgeText="Phiên làm bài đang diễn ra"
                title={
                    guestConflict &&
                    guestConflict.activeSession.testId ===
                        guestConflict.targetExamId
                        ? 'Tiếp tục bài thi thử đang dở?'
                        : 'Bạn đang có bài thi thử chưa hoàn thành'
                }
                primaryLabel={
                    guestConflict &&
                    guestConflict.activeSession.testId ===
                        guestConflict.targetExamId
                        ? 'Tiếp tục làm bài'
                        : 'Làm tiếp bài đang dở'
                }
                onPrimary={() => {
                    if (!guestConflict) return
                    const target = guestConflict.activeSession
                    setGuestConflict(null)
                    resumeExamSession(target, navigate)
                }}
                secondaryLabel={
                    guestConflict &&
                    guestConflict.activeSession.testId !==
                        guestConflict.targetExamId
                        ? 'Bắt đầu đề mới này'
                        : 'Đóng'
                }
                secondaryDisabled={startingGuestExam}
                onSecondary={() => {
                    if (!guestConflict) return
                    if (
                        guestConflict.activeSession.testId ===
                        guestConflict.targetExamId
                    ) {
                        setGuestConflict(null)
                    } else {
                        void proceedStartGuestExam(guestConflict.targetExamId)
                    }
                }}
                tertiaryLabel={
                    guestConflict &&
                    guestConflict.activeSession.testId !==
                        guestConflict.targetExamId
                        ? 'Hủy'
                        : undefined
                }
                onTertiary={() => setGuestConflict(null)}
                onDismiss={() => setGuestConflict(null)}
            >
                {guestConflict && (
                    <p>
                        {guestConflict.activeSession.testId ===
                        guestConflict.targetExamId ? (
                            <>
                                Bạn đang có lượt làm dở{' '}
                                <strong>
                                    {guestConflict.activeSession.title}
                                </strong>{' '}
                                ({guestConflict.activeSession.progressLabel}).
                                Bạn có muốn tiếp tục ngay không?
                            </>
                        ) : (
                            <>
                                Bạn đang làm dở{' '}
                                <strong>
                                    {guestConflict.activeSession.title}
                                </strong>{' '}
                                ({guestConflict.activeSession.progressLabel}).
                                Bạn muốn làm tiếp bài trước hay bắt đầu{' '}
                                <strong>{guestConflict.targetExamTitle}</strong>
                                ?
                            </>
                        )}
                    </p>
                )}
            </ExamSessionModal>
        </>
    )
}
