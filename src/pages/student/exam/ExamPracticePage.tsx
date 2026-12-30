import { useState, useMemo, useCallback, useEffect } from 'react'
import { useNavigate, useSearchParams } from 'react-router-dom'
import s from './ExamPracticePage.module.css'

import TextType from '@/components/common/text/TextType'
import SkillCard from '@/components/common/card/SkillCard'
import type { SkillAccent } from '@/components/common/card/SkillIllustrations'
import ExamSectionHeader from '@/components/feature/exams/ExamSectionHeader'
import Pagination from '@/components/common/menu/Pagination'
import ExamListCard from './ExamListCard'
import ExamGrid from '@/components/feature/exams/ExamGrid'
import { ButtonPrimary } from '@/components/common/button/ButtonPrimary'
import ButtonGhost from '@/components/common/button/ButtonGhost'
import { Modal } from '@/components/core/Modal'
import { ExamSessionModal } from '@/components/feature/exams/shared/ExamSessionModal'

import ExamFilterBar, {
    type ExamFilterState,
    type FullTestSort,
    type HubMode,
} from '@/components/feature/exams/bank/ExamFilterBar'
import SectionBundleCard from '@/components/feature/exams/bank/SectionBundleCard'
import WritingBankCard from '@/components/feature/exams/bank/WritingBankCard'
import {
    SpeakingCueCardsGrid,
    SpeakingTopicsGrid,
} from '@/components/feature/exams/bank/SpeakingBankGrid'
import CustomPracticeModal from '@/components/feature/exams/bank/CustomPracticeModal'

import { useSession } from '@/stores/session.store'
import { useUIStore } from '@/stores/ui.store'
import { useDialog } from '@/hooks/useDialog'
import { testApi } from '@/lib/test'
import { contentBankApi } from '@/lib/contentBank'
import {
    fetchActiveStudentExamSessions,
    resumeExamSession,
    type ActiveExamSession,
} from '@/lib/activeExamSession'
import type { StudentTestListItem, TestListItem } from '@/types/test.types'
import { DifficultyLevel, QuestionType, SkillArea } from '@/types/test.types'
import type {
    BankFacetsResponse,
    PracticeGenerateRequest,
    PracticeGenerateResponse,
    SectionBundleBankItem,
    SpeakingCueCardBankItem,
    SpeakingPracticeMode,
    SpeakingTopicBankItem,
    WritingBankItem,
} from '@/types/contentBank.types'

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

const VALID_SKILLS = new Set<string>([
    SkillArea.LISTENING,
    SkillArea.READING,
    SkillArea.WRITING,
    SkillArea.SPEAKING,
])

const VALID_DIFFICULTIES = new Set<string>([
    DifficultyLevel.VERY_EASY,
    DifficultyLevel.EASY,
    DifficultyLevel.MEDIUM,
    DifficultyLevel.HARD,
    DifficultyLevel.VERY_HARD,
])

const DIFFICULTY_RANK: Record<string, number> = {
    [DifficultyLevel.VERY_EASY]: 1,
    [DifficultyLevel.EASY]: 2,
    [DifficultyLevel.MEDIUM]: 3,
    [DifficultyLevel.HARD]: 4,
    [DifficultyLevel.VERY_HARD]: 5,
}

const PAGE_SIZE_FULL = 6
const PAGE_SIZE_BANK = 12

function parseInitialFilterState(sp: URLSearchParams): ExamFilterState {
    const rawMode = sp.get('mode')
    const mode: HubMode = rawMode === 'section' ? 'section' : 'full'
    const rawSkill = sp.get('skill')?.toLowerCase() ?? ''
    const skill = VALID_SKILLS.has(rawSkill)
        ? (rawSkill as SkillArea)
        : mode === 'section'
          ? SkillArea.READING
          : null
    const rawPart = Number.parseInt(sp.get('part') ?? '', 10)
    const part =
        Number.isFinite(rawPart) && rawPart >= 1 && rawPart <= 4
            ? rawPart
            : mode === 'section' && skill === SkillArea.SPEAKING
              ? 1
              : null
    const rawDiff = sp.get('difficulty')?.toLowerCase() ?? ''
    const difficulty = VALID_DIFFICULTIES.has(rawDiff)
        ? (rawDiff as DifficultyLevel)
        : null
    const rawQt = sp.get('qtype') ?? ''
    const questionTypes = rawQt
        .split(',')
        .map((x) => x.trim())
        .filter(Boolean)
    const rawStatus = sp.get('status')
    const status =
        rawStatus === 'unseen' || rawStatus === 'attempted' ? rawStatus : 'all'
    const rawSort = sp.get('sort')
    const sort: FullTestSort =
        rawSort === 'difficulty_asc' || rawSort === 'difficulty_desc'
            ? rawSort
            : 'newest'

    return {
        mode,
        skill,
        part,
        difficulty,
        search: sp.get('q') ?? '',
        questionTypes,
        source: sp.get('source') || null,
        status,
        chartType: sp.get('chart_type') || null,
        essayType: sp.get('essay_type') || null,
        category: sp.get('category') || null,
        hasSampleEssay: sp.get('sample') === '1',
        sort,
    }
}

function buildSearchParams(state: ExamFilterState): URLSearchParams {
    const sp = new URLSearchParams()
    if (state.mode === 'section') sp.set('mode', 'section')
    if (state.skill) sp.set('skill', state.skill)
    if (state.part !== null) sp.set('part', String(state.part))
    if (state.difficulty) sp.set('difficulty', state.difficulty)
    if (state.search.trim()) sp.set('q', state.search.trim())
    if (state.questionTypes.length > 0) {
        sp.set('qtype', state.questionTypes.join(','))
    }
    if (state.source) sp.set('source', state.source)
    if (state.status !== 'all') sp.set('status', state.status)
    if (state.chartType) sp.set('chart_type', state.chartType)
    if (state.essayType) sp.set('essay_type', state.essayType)
    if (state.category) sp.set('category', state.category)
    if (state.hasSampleEssay) sp.set('sample', '1')
    if (state.sort !== 'newest') sp.set('sort', state.sort)
    return sp
}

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
    const isAuthenticated = Boolean(sessionState?.user)
    const isStudentRole = userRole === 'student' || userRole === 'guest_student'
    const examUserRole: 'student' | 'teacher' | 'admin' =
        userRole === 'teacher' || userRole === 'ta'
            ? 'teacher'
            : userRole === 'center_admin' ||
                userRole === 'system_admin' ||
                userRole === 'office_admin'
              ? 'admin'
              : 'student'

    const navigate = useNavigate()
    const [searchParams, setSearchParams] = useSearchParams()
    const { alert } = useDialog()

    const [filters, setFilters] = useState<ExamFilterState>(() =>
        parseInitialFilterState(searchParams)
    )
    const [displayMode, setDisplayMode] = useState<'grid' | 'list'>('grid')
    const [currentPage, setCurrentPage] = useState(0)
    const [showGradientName, setShowGradientName] = useState(false)
    const [randomModalOpen, setRandomModalOpen] = useState(false)

    // Full tests API state
    const [tests, setTests] = useState<ExamItem[]>([])
    const [loadingTests, setLoadingTests] = useState(true)
    const [testsError, setTestsError] = useState<string | null>(null)

    // Content Bank API state
    const [facets, setFacets] = useState<BankFacetsResponse | null>(null)
    const [bankLoading, setBankLoading] = useState(false)
    const [bankError, setBankError] = useState<string | null>(null)
    const [bankActionError, setBankActionError] = useState<string | null>(null)
    const [launchingKey, setLaunchingKey] = useState<string | null>(null)

    const [sections, setSections] = useState<SectionBundleBankItem[]>([])
    const [sectionsTotal, setSectionsTotal] = useState(0)
    const [writingItems, setWritingItems] = useState<WritingBankItem[]>([])
    const [writingTotal, setWritingTotal] = useState(0)
    const [speakingTopics, setSpeakingTopics] = useState<
        SpeakingTopicBankItem[]
    >([])
    const [speakingCueCards, setSpeakingCueCards] = useState<
        SpeakingCueCardBankItem[]
    >([])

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
        pendingAction: () => Promise<void>
        targetTitle: string
    } | null>(null)
    const [startingNewExam, setStartingNewExam] = useState(false)

    const searchParamsString = searchParams.toString()
    useEffect(() => {
        setFilters(
            parseInitialFilterState(new URLSearchParams(searchParamsString))
        )
    }, [searchParamsString])

    const updateFilters = useCallback(
        (patch: Partial<ExamFilterState>) => {
            if (patch.mode === 'section' && !isAuthenticated) {
                navigate('/login')
                return
            }
            setFilters((prev) => {
                const next = { ...prev, ...patch }
                const sp = buildSearchParams(next)
                setSearchParams(sp, { replace: true })
                return next
            })
            setCurrentPage(0)
            setBankActionError(null)
        },
        [isAuthenticated, navigate, setSearchParams]
    )

    const handleClearAllFilters = useCallback(() => {
        const cleared: ExamFilterState = {
            mode: filters.mode,
            skill:
                filters.mode === 'section'
                    ? (filters.skill ?? SkillArea.READING)
                    : null,
            part:
                filters.mode === 'section' &&
                filters.skill === SkillArea.SPEAKING
                    ? 1
                    : null,
            difficulty: null,
            search: '',
            questionTypes: [],
            source: null,
            status: 'all',
            chartType: null,
            essayType: null,
            category: null,
            hasSampleEssay: false,
            sort: 'newest',
        }
        setFilters(cleared)
        setSearchParams(buildSearchParams(cleared), { replace: true })
        setCurrentPage(0)
        setBankActionError(null)
    }, [filters.mode, filters.skill, setSearchParams])

    const activeFilterCount = useMemo(() => {
        let count = 0
        if (
            filters.difficulty &&
            !(
                filters.mode === 'section' &&
                filters.skill === SkillArea.SPEAKING
            )
        ) {
            count += 1
        }
        if (filters.questionTypes.length > 0)
            count += filters.questionTypes.length
        if (filters.source) count += 1
        if (filters.status !== 'all') count += 1
        if (filters.chartType) count += 1
        if (filters.essayType) count += 1
        if (filters.category) count += 1
        if (filters.hasSampleEssay) count += 1
        return count
    }, [filters])

    const loadTests = useCallback(async () => {
        setLoadingTests(true)
        setTestsError(null)
        try {
            const raw: unknown = isStudentRole
                ? await testApi.listStudentTests({ limit: 100 })
                : await testApi.listTests({ limit: 100 })
            setTests(extractExamArray(raw))
        } catch (err: unknown) {
            console.error('Failed to load tests:', err)
            setTestsError(
                err instanceof Error
                    ? err.message
                    : 'Không thể tải danh sách bài thi'
            )
        } finally {
            setLoadingTests(false)
        }
    }, [isStudentRole])

    useEffect(() => {
        void loadTests()
    }, [loadTests])

    // Load facets for current bank skill
    useEffect(() => {
        if (filters.mode !== 'section' || !filters.skill) {
            setFacets(null)
            return
        }
        let cancelled = false
        contentBankApi
            .getBankFacets(filters.skill)
            .then((data) => {
                if (!cancelled) setFacets(data)
            })
            .catch(() => {
                if (!cancelled) setFacets(null)
            })
        return () => {
            cancelled = true
        }
    }, [filters.mode, filters.skill])

    // Load bank items when in section mode
    const loadBankItems = useCallback(async () => {
        if (filters.mode !== 'section' || !filters.skill) return
        setBankLoading(true)
        setBankError(null)
        try {
            const skip = currentPage * PAGE_SIZE_BANK
            if (
                filters.skill === SkillArea.READING ||
                filters.skill === SkillArea.LISTENING
            ) {
                const res = await contentBankApi.listSectionBundles({
                    skill: filters.skill,
                    part_number: filters.part ?? undefined,
                    question_types:
                        filters.questionTypes.length > 0
                            ? filters.questionTypes
                            : undefined,
                    source: filters.source ?? undefined,
                    difficulty: filters.difficulty ?? undefined,
                    search: filters.search.trim() || undefined,
                    status:
                        filters.status === 'all' ? undefined : filters.status,
                    skip,
                    limit: PAGE_SIZE_BANK,
                })
                setSections(res.items)
                setSectionsTotal(res.total)
            } else if (filters.skill === SkillArea.WRITING) {
                const task =
                    filters.part === 1 || filters.part === 2
                        ? filters.part
                        : undefined
                const res = await contentBankApi.listWritingPrompts({
                    task,
                    chart_type: filters.chartType ?? undefined,
                    essay_type: filters.essayType ?? undefined,
                    difficulty: filters.difficulty ?? undefined,
                    source: filters.source ?? undefined,
                    has_sample_essay: filters.hasSampleEssay ? true : undefined,
                    search: filters.search.trim() || undefined,
                    skip,
                    limit: PAGE_SIZE_BANK,
                })
                setWritingItems(res.items)
                setWritingTotal(res.total)
            } else if (filters.skill === SkillArea.SPEAKING) {
                if (filters.part === 2) {
                    const items = await contentBankApi.listSpeakingCueCards({
                        category: filters.category ?? undefined,
                        source: filters.source ?? undefined,
                        search: filters.search.trim() || undefined,
                        include_part3: true,
                    })
                    setSpeakingCueCards(items)
                } else {
                    const items = await contentBankApi.listSpeakingTopics({
                        source: filters.source ?? undefined,
                        search: filters.search.trim() || undefined,
                    })
                    setSpeakingTopics(items)
                }
            }
        } catch (err: unknown) {
            setBankError(
                err instanceof Error
                    ? err.message
                    : 'Không thể tải kho câu hỏi. Vui lòng thử lại.'
            )
        } finally {
            setBankLoading(false)
        }
    }, [filters, currentPage])

    useEffect(() => {
        if (filters.mode === 'section') {
            void loadBankItems()
        }
    }, [filters.mode, loadBankItems])

    const handleGreetingComplete = useCallback(() => {
        setShowGradientName(true)
    }, [])

    const navigateToGeneratedAttempt = useCallback(
        (res: PracticeGenerateResponse) => {
            localStorage.setItem(
                `attempt_${res.attempt_id}`,
                JSON.stringify({
                    attemptId: res.attempt_id,
                    testId: res.test_id,
                    startedAt: new Date().toISOString(),
                })
            )
            navigate(`/student/tests/${res.test_id}/take/${res.attempt_id}`)
        },
        [navigate]
    )

    const launchGeneratedPractice = useCallback(
        async (
            key: string,
            payload: PracticeGenerateRequest,
            targetTitle: string
        ) => {
            setLaunchingKey(key)
            setBankActionError(null)
            const run = async () => {
                setStartingNewExam(true)
                try {
                    const res = await contentBankApi.generatePractice(payload)
                    setResumeConflict(null)
                    navigateToGeneratedAttempt(res)
                } catch (err: unknown) {
                    setBankActionError(
                        err instanceof Error
                            ? err.message
                            : 'Không thể tạo phiên luyện tập lúc này.'
                    )
                } finally {
                    setStartingNewExam(false)
                }
            }
            try {
                if (isStudentRole) {
                    const activeSessions =
                        await fetchActiveStudentExamSessions().catch(() => [])
                    if (activeSessions.length > 0) {
                        setResumeConflict({
                            activeSession: activeSessions[0],
                            pendingAction: run,
                            targetTitle,
                        })
                        return
                    }
                }
                await run()
            } finally {
                setLaunchingKey(null)
            }
        },
        [isStudentRole, navigateToGeneratedAttempt]
    )

    const handleExamClick = async (examId: string) => {
        if (isStudentRole) {
            navigate(`/student/tests/${examId}`)
        } else {
            navigate(`/teacher/tests/${examId}/view`)
        }
    }

    const handleGradingClick = (examId: string) => {
        navigate(`/teacher/grading/${examId}`)
    }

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
            alert('Không thể tải lịch sử làm bài: ' + msg)
        } finally {
            setLoadingAttempts(false)
        }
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
            if (sk && VALID_SKILLS.has(sk)) {
                counts[sk as SkillArea] += 1
            }
        }
        return counts
    }, [tests])

    const filteredExams = useMemo(() => {
        let list = [...tests]
        if (filters.skill) {
            list = list.filter((t) => getExamSkill(t) === filters.skill)
        }
        if (filters.difficulty) {
            list = list.filter((t) => t.difficulty === filters.difficulty)
        }
        if (filters.search.trim()) {
            const q = filters.search.trim().toLowerCase()
            list = list.filter(
                (t) =>
                    t.title.toLowerCase().includes(q) ||
                    (t.description ?? '').toLowerCase().includes(q)
            )
        }
        if (filters.sort === 'difficulty_asc') {
            list.sort(
                (a, b) =>
                    (DIFFICULTY_RANK[a.difficulty] ?? 3) -
                    (DIFFICULTY_RANK[b.difficulty] ?? 3)
            )
        } else if (filters.sort === 'difficulty_desc') {
            list.sort(
                (a, b) =>
                    (DIFFICULTY_RANK[b.difficulty] ?? 3) -
                    (DIFFICULTY_RANK[a.difficulty] ?? 3)
            )
        }
        return list
    }, [tests, filters])

    const showSkillOverview =
        filters.mode === 'full' &&
        filters.skill === null &&
        filters.difficulty === null &&
        filters.search.trim().length === 0

    const totalPagesFull = Math.ceil(filteredExams.length / PAGE_SIZE_FULL)
    const safePageFull =
        totalPagesFull > 0 ? Math.min(currentPage, totalPagesFull - 1) : 0
    const paginatedExams = useMemo(
        () =>
            filteredExams.slice(
                safePageFull * PAGE_SIZE_FULL,
                (safePageFull + 1) * PAGE_SIZE_FULL
            ),
        [filteredExams, safePageFull]
    )

    const bankTotalItems =
        filters.skill === SkillArea.READING ||
        filters.skill === SkillArea.LISTENING
            ? sectionsTotal
            : filters.skill === SkillArea.WRITING
              ? writingTotal
              : filters.part === 2
                ? speakingCueCards.length
                : speakingTopics.length

    const bankTotalPages = Math.ceil(bankTotalItems / PAGE_SIZE_BANK)

    const pagedSpeakingTopics = useMemo(
        () =>
            speakingTopics.slice(
                currentPage * PAGE_SIZE_BANK,
                (currentPage + 1) * PAGE_SIZE_BANK
            ),
        [speakingTopics, currentPage]
    )
    const pagedSpeakingCueCards = useMemo(
        () =>
            speakingCueCards.slice(
                currentPage * PAGE_SIZE_BANK,
                (currentPage + 1) * PAGE_SIZE_BANK
            ),
        [speakingCueCards, currentPage]
    )

    const handlePracticeSection = (item: SectionBundleBankItem) => {
        const sk =
            item.skill.toLowerCase() === SkillArea.LISTENING
                ? SkillArea.LISTENING
                : SkillArea.READING
        void launchGeneratedPractice(
            `section:${item.passage_id}`,
            {
                skill: sk,
                mode: 'single_part',
                passage_ids: [item.passage_id],
            },
            item.title
        )
    }

    const handlePracticeWriting = (item: WritingBankItem) => {
        const isTask1 = item.question_type === QuestionType.WRITING_TASK_1
        void launchGeneratedPractice(
            `writing:${item.id}`,
            {
                skill: SkillArea.WRITING,
                mode: isTask1 ? 'task_1' : 'task_2',
                writing_question_ids: [item.id],
            },
            item.title
        )
    }

    const handlePracticeSpeakingTopic = (topic: string) => {
        void launchGeneratedPractice(
            `topic:${topic}`,
            {
                skill: SkillArea.SPEAKING,
                mode: 'only_part_1',
                topics: [topic],
            },
            `Speaking Part 1: ${topic}`
        )
    }

    const handlePracticeSpeakingCueCard = (
        id: string,
        mode: SpeakingPracticeMode
    ) => {
        void launchGeneratedPractice(
            `cue:${id}:${mode}`,
            {
                skill: SkillArea.SPEAKING,
                mode,
                cue_card_ids: [id],
            },
            mode === 'only_part_2'
                ? 'Speaking Part 2 Cue Card'
                : 'Speaking Part 2 + 3'
        )
    }

    const renderFullTestContent = () => {
        if (loadingTests) {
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
                    ))}
                </div>
            )
        }

        if (testsError) {
            return (
                <div className={s.examListContainer}>
                    <div className={s.errorState}>
                        <p className={s.errorText}>{testsError}</p>
                        <ButtonPrimary onClick={() => void loadTests()}>
                            Thử lại
                        </ButtonPrimary>
                    </div>
                </div>
            )
        }

        if (showSkillOverview) {
            return (
                <div className={s.skillGrid}>
                    {SKILLS.map((skill) => (
                        <SkillCard
                            key={skill.value}
                            skillName={skill.name}
                            eyebrow={skill.eyebrow}
                            subtitle={skill.subtitle}
                            accent={skill.accent}
                            countLabel={`${skillCounts[skill.value]} đề thi`}
                            onClick={() =>
                                updateFilters({ skill: skill.value })
                            }
                        />
                    ))}
                </div>
            )
        }

        const skillInfo = SKILLS.find((item) => item.value === filters.skill)
        const title = skillInfo
            ? `Bài thi kỹ năng: ${skillInfo.name}`
            : 'Tất cả đề Full Test'

        return (
            <div className={s.examSection}>
                <ExamSectionHeader
                    title={title}
                    subtitle={
                        skillInfo?.subtitle ||
                        'Đánh giá năng lực IELTS chuẩn 9.0 với độ khó và Target Band hiệu chuẩn thực tế.'
                    }
                    accent={skillInfo?.accent ?? 'reading'}
                    count={filteredExams.length}
                    onBackClick={
                        filters.skill
                            ? () => updateFilters({ skill: null })
                            : undefined
                    }
                />
                {displayMode === 'grid' ? (
                    <ExamGrid
                        exams={paginatedExams}
                        onExamClick={(id) => void handleExamClick(id)}
                        onHistoryClick={(id) => void handleHistoryClick(id)}
                        onGradingClick={
                            userRole === 'teacher' || userRole === 'ta'
                                ? handleGradingClick
                                : undefined
                        }
                        userRole={examUserRole}
                        searchQuery={filters.search}
                        onClearSearch={handleClearAllFilters}
                    />
                ) : (
                    <ExamListCard
                        hideHeader
                        title={title}
                        exams={paginatedExams}
                        onExamClick={(id) => void handleExamClick(id)}
                        onHistoryClick={(id) => void handleHistoryClick(id)}
                        onGradingClick={
                            userRole === 'teacher' || userRole === 'ta'
                                ? handleGradingClick
                                : undefined
                        }
                        isLoading={false}
                        viewMode="list"
                        userRole={examUserRole}
                        searchQuery={filters.search}
                        onClearSearch={handleClearAllFilters}
                    />
                )}
                <Pagination
                    currentPage={safePageFull}
                    totalPages={totalPagesFull}
                    onPageChange={setCurrentPage}
                />
            </div>
        )
    }

    const renderSectionBankContent = () => {
        if (bankLoading) {
            return (
                <div
                    className={s.examSkeletonGrid}
                    aria-busy="true"
                    aria-label="Đang tải kho bài luyện tập"
                >
                    {[0, 1, 2, 3, 4, 5].map((idx) => (
                        <div key={idx} className={s.examSkeletonCard}>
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
                    ))}
                </div>
            )
        }

        if (bankError) {
            return (
                <div className={s.bankEmptyState}>
                    <p className={s.bankEmptyTitle}>Không tải được kho đề</p>
                    <p className={s.bankEmptyDesc}>{bankError}</p>
                    <ButtonPrimary onClick={() => void loadBankItems()}>
                        Thử lại
                    </ButtonPrimary>
                </div>
            )
        }

        const isReadingOrListening =
            filters.skill === SkillArea.READING ||
            filters.skill === SkillArea.LISTENING

        return (
            <div className={s.bankSection}>
                {bankActionError && (
                    <div className={s.inlineActionError} role="alert">
                        {bankActionError}
                    </div>
                )}

                <div className={s.bankCountBar}>
                    <span>
                        Hiển thị <strong>{bankTotalItems}</strong> mục trong kho{' '}
                        {filters.skill === SkillArea.READING
                            ? 'Reading'
                            : filters.skill === SkillArea.LISTENING
                              ? 'Listening'
                              : filters.skill === SkillArea.WRITING
                                ? 'Writing'
                                : filters.part === 2
                                  ? 'Speaking Part 2 & 3'
                                  : 'Speaking Part 1'}
                    </span>
                </div>

                {bankTotalItems === 0 ? (
                    <div className={s.bankEmptyState}>
                        <h3 className={s.bankEmptyTitle}>
                            Không có bài phù hợp với bộ lọc hiện tại
                        </h3>
                        <p className={s.bankEmptyDesc}>
                            Hãy thử xóa bớt điều kiện lọc hoặc bấm Tạo đề Random
                            để hệ thống chọn bài tự động.
                        </p>
                        <ButtonGhost onClick={handleClearAllFilters}>
                            Xóa bộ lọc
                        </ButtonGhost>
                    </div>
                ) : (
                    <div
                        className={
                            displayMode === 'list' ? s.bankList : s.bankGrid
                        }
                        data-view-mode={displayMode}
                    >
                        {isReadingOrListening ? (
                            sections.map((item) => (
                                <SectionBundleCard
                                    key={item.passage_id}
                                    item={item}
                                    viewMode={displayMode}
                                    busy={
                                        launchingKey ===
                                        `section:${item.passage_id}`
                                    }
                                    onPractice={handlePracticeSection}
                                />
                            ))
                        ) : filters.skill === SkillArea.WRITING ? (
                            writingItems.map((item) => (
                                <WritingBankCard
                                    key={item.id}
                                    item={item}
                                    viewMode={displayMode}
                                    busy={launchingKey === `writing:${item.id}`}
                                    onPractice={handlePracticeWriting}
                                />
                            ))
                        ) : filters.part === 2 ? (
                            <SpeakingCueCardsGrid
                                cueCards={pagedSpeakingCueCards}
                                busyKey={launchingKey}
                                viewMode={displayMode}
                                onPracticeCueCard={
                                    handlePracticeSpeakingCueCard
                                }
                            />
                        ) : (
                            <SpeakingTopicsGrid
                                topics={pagedSpeakingTopics}
                                busyKey={launchingKey}
                                viewMode={displayMode}
                                onPracticeTopic={handlePracticeSpeakingTopic}
                            />
                        )}
                    </div>
                )}

                <Pagination
                    currentPage={currentPage}
                    totalPages={bankTotalPages}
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

                <ExamFilterBar
                    state={filters}
                    facets={facets}
                    displayMode={displayMode}
                    uiMode={uiMode}
                    activeFilterCount={activeFilterCount}
                    showViewToggle={!showSkillOverview}
                    onChange={updateFilters}
                    onDisplayModeChange={setDisplayMode}
                    onClearAll={handleClearAllFilters}
                    onOpenRandomModal={() => {
                        if (!isAuthenticated) {
                            navigate('/login')
                            return
                        }
                        setRandomModalOpen(true)
                    }}
                />

                <div className={s.contentArea}>
                    {filters.mode === 'section'
                        ? renderSectionBankContent()
                        : renderFullTestContent()}
                </div>
            </main>

            <CustomPracticeModal
                isOpen={randomModalOpen}
                initialSkill={filters.skill}
                uiMode={uiMode}
                isStudentRole={isStudentRole}
                onClose={() => setRandomModalOpen(false)}
                onGenerated={navigateToGeneratedAttempt}
                onConflictDetected={(
                    activeSession,
                    pendingAction,
                    targetTitle
                ) => {
                    setResumeConflict({
                        activeSession,
                        pendingAction: async () => {
                            setStartingNewExam(true)
                            try {
                                await pendingAction()
                                setResumeConflict(null)
                            } catch (err: unknown) {
                                setResumeConflict(null)
                                setBankActionError(
                                    err instanceof Error
                                        ? err.message
                                        : 'Không thể tạo phiên luyện tập.'
                                )
                            } finally {
                                setStartingNewExam(false)
                            }
                        },
                        targetTitle,
                    })
                }}
            />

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
                title="Bạn đang có bài kiểm tra chưa hoàn thành"
                primaryLabel="Làm tiếp bài đang dở"
                onPrimary={() => {
                    if (!resumeConflict) return
                    const target = resumeConflict.activeSession
                    setResumeConflict(null)
                    resumeExamSession(target, navigate)
                }}
                secondaryLabel="Bắt đầu phiên mới này"
                secondaryDisabled={startingNewExam}
                onSecondary={() => {
                    if (!resumeConflict) return
                    void resumeConflict.pendingAction()
                }}
                tertiaryLabel="Hủy"
                onTertiary={() => setResumeConflict(null)}
                onDismiss={() => setResumeConflict(null)}
            >
                {resumeConflict && (
                    <p>
                        Bạn đang làm dở{' '}
                        <strong>{resumeConflict.activeSession.title}</strong> (
                        {resumeConflict.activeSession.progressLabel}). Bạn muốn
                        quay lại làm tiếp hay bắt đầu{' '}
                        <strong>{resumeConflict.targetTitle}</strong>?
                    </p>
                )}
            </ExamSessionModal>
        </div>
    )
}
