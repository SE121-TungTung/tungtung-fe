import { useEffect, useState, useRef, useCallback } from 'react'
import { useParams, useNavigate, useSearchParams } from 'react-router-dom'
import s from './TestTakerWrapper.module.css'

import { testApi } from '@/lib/test'
import {
    type BatchSubmitSpeakingResponse,
    type Test,
    SkillArea,
    TestType,
} from '@/types/test.types'
import { enhanceTestWithQuestionNumbers } from '@/utils/examHelpers'

// Hooks
import { useTestTimer } from '@/hooks/useTestTimer'
import { useAnswerManager } from '@/hooks/useAnswerManager'
import { useTestSubmit } from '@/hooks/useTestSubmit'
import { useDialog } from '@/hooks/useDialog'
import { useExamExitGuard } from '@/hooks/useExamExitGuard'
import { useForceLightExamTheme } from '@/hooks/useForceLightExamTheme'

// Shared Components
import { TestHeader } from '@/components/feature/exams/shared/TextHeader'
import { TestFooter } from '@/components/feature/exams/shared/TextFooter'
import { ExamSessionModal } from '@/components/feature/exams/shared/ExamSessionModal'

// Section Views
import ListeningSectionView from './views/ListeningSectionView'
import ReadingSectionView from './views/ReadingSectionView'
import WritingSectionView from './views/WritingSectionView'
import SpeakingSectionView from './views/SpeakingSectionView'

// Confirmation Dialog
import { SubmitConfirmationDialog } from './SubmitConfirmationDialog'

// Types
import type { EnhancedSection } from '../QuestionGroupRenderer'

// SVG Icons
import HeadphoneIcon from '@/assets/Headphone.svg'
import BookOpenIcon from '@/assets/Book Open.svg'
import PenIcon from '@/assets/Pen.svg'
import MicrophoneIcon from '@/assets/Microphone.svg'
import FileIcon from '@/assets/File.svg'

// ============================================
// MAIN WRAPPER COMPONENT
// ============================================
export default function TestTakerWrapper() {
    useForceLightExamTheme()
    const { testId, attemptId } = useParams<{
        testId: string
        attemptId: string
    }>()
    const [searchParams] = useSearchParams()
    const navigate = useNavigate()
    const { confirm: showConfirm } = useDialog()

    // --- STATE MANAGEMENT ---
    const [test, setTest] = useState<Test | null>(null)
    const [sections, setSections] = useState<EnhancedSection[]>([])
    const [isLoading, setIsLoading] = useState(true)
    const [currentSectionIndex, setCurrentSectionIndex] = useState(0)
    const [currentPartIndex, setCurrentPartIndex] = useState(0)
    const [currentQuestionNumber, setCurrentQuestionNumber] = useState(1)
    const [reviewedQuestions, setReviewedQuestions] = useState<Set<number>>(
        new Set()
    )
    const [testFinished, setTestFinished] = useState(false)
    const [startTime, setStartTime] = useState('')
    const [speakingResults, setSpeakingResults] =
        useState<BatchSubmitSpeakingResponse | null>(null)
    const [modeOverride, setModeOverride] = useState<
        'practice' | 'exam' | null
    >(null)

    // Refs for question navigation & highlights
    const questionElementRefs = useRef<Map<string, HTMLElement | null>>(
        new Map()
    )
    const clearHighlightsRef = useRef<(() => void) | null>(null)
    const isListeningAudioPlayingRef = useRef(false)

    // --- HOOKS ---
    const { answers, handleAnswerChange, clearAnswers, saveAnswersNow } =
        useAnswerManager({
            attemptId: attemptId || '',
            enabled: !!attemptId && !testFinished,
        })

    const {
        isExitModalOpen,
        requestManualExit,
        cancelExit,
        confirmExit,
        markNavigationAllowed,
    } = useExamExitGuard({
        isActive: !isLoading && Boolean(test) && !testFinished,
        fallbackExitPath: '/student/tests',
        sessionKey: attemptId,
        onBeforeExit: saveAnswersNow,
    })

    const { submit, isSubmitting } = useTestSubmit({
        attemptId: attemptId || '',
        onSuccess: () => {
            clearHighlightsRef.current?.()
            clearAnswers()
            if (attemptId) {
                localStorage.removeItem(`speakingResults_${attemptId}`)
                localStorage.removeItem(`speakingUploads_${attemptId}`)
                localStorage.removeItem(`listeningFinished_${attemptId}`)
                localStorage.removeItem(`listeningFinished_${attemptId}_pos`)
            }
            markNavigationAllowed()
            setTestFinished(true)
            navigate(`/student/tests/results/${attemptId}`)
        },
    })

    const handleTimeoutSubmit = useCallback(async () => {
        saveAnswersNow()
        const hasSpeaking = sections.some(
            (sec) => sec.skillArea === SkillArea.SPEAKING
        )
        if (hasSpeaking && !speakingResults && attemptId) {
            try {
                const rawUploads = localStorage.getItem(
                    `speakingUploads_${attemptId}`
                )
                if (rawUploads) {
                    const parsed = JSON.parse(rawUploads) as Record<
                        string,
                        {
                            status?: string
                            file?: {
                                fileUploadId?: string
                                durationSeconds?: number
                            }
                        }
                    >
                    const responses = Object.entries(parsed)
                        .filter(
                            ([, entry]) =>
                                entry?.status === 'uploaded' &&
                                entry?.file?.fileUploadId
                        )
                        .map(([questionId, entry]) => ({
                            questionId,
                            fileUploadId: entry.file!.fileUploadId!,
                            durationSeconds: entry.file?.durationSeconds,
                            flaggedForReview: false,
                        }))
                    if (responses.length > 0) {
                        await testApi.batchSubmitSpeaking(attemptId, {
                            responses,
                        })
                    }
                }
            } catch (err) {
                console.error(
                    'Failed to auto-submit speaking recordings on timeout:',
                    err
                )
            }
        }
        markNavigationAllowed()
        setTestFinished(true)
        await submit(answers)
    }, [
        answers,
        attemptId,
        markNavigationAllowed,
        saveAnswersNow,
        sections,
        speakingResults,
        submit,
    ])

    const { timeLeft, formattedTime, isLowTime } = useTestTimer({
        startTime,
        timeLimitMinutes: test?.timeLimitMinutes || null,
        onTimeout: () => {
            void handleTimeoutSubmit()
        },
        enabled: !!startTime && !testFinished && !isSubmitting,
    })

    const handlePauseExit = () => {
        requestManualExit()
    }

    // --- DATA INITIALIZATION ---
    useEffect(() => {
        const initData = async () => {
            if (!testId || !attemptId) return

            try {
                const testData = await testApi.getTest(testId)
                setTest(testData)

                const enhanced = enhanceTestWithQuestionNumbers(testData)
                setSections(enhanced.sections)

                const attemptDataStr = localStorage.getItem(
                    `attempt_${attemptId}`
                )
                const attemptStartTime = attemptDataStr
                    ? JSON.parse(attemptDataStr).startedAt
                    : new Date().toISOString()

                if (!attemptDataStr) {
                    localStorage.setItem(
                        `attempt_${attemptId}`,
                        JSON.stringify({
                            attemptId,
                            testId,
                            startedAt: attemptStartTime,
                        })
                    )
                }

                setStartTime(attemptStartTime)
            } catch (err) {
                console.error('Error loading test:', err)
            } finally {
                setIsLoading(false)
            }
        }

        initData()
    }, [testId, attemptId])

    // Load speaking results from localStorage on mount
    useEffect(() => {
        if (!attemptId) return
        const saved = localStorage.getItem(`speakingResults_${attemptId}`)
        if (saved) {
            try {
                setSpeakingResults(JSON.parse(saved))
            } catch (err) {
                console.error('Failed to parse saved speaking results:', err)
            }
        }
    }, [attemptId])

    // --- HANDLERS ---
    const onAnswerChange = useCallback(
        (id: string, val: Parameters<typeof handleAnswerChange>[1]) => {
            if (testFinished) return
            handleAnswerChange(id, val)
        },
        [testFinished, handleAnswerChange]
    )

    const confirmAudioSwitchIfPlaying = useCallback(async () => {
        if (!isListeningAudioPlayingRef.current) return true
        return showConfirm({
            title: 'Âm thanh đang phát',
            message:
                'Âm thanh của phần hiện tại đang phát. Nếu chuyển phần, hệ thống sẽ tạm dừng và lưu lại vị trí đang nghe để bạn tiếp tục sau. Bạn muốn chuyển ngay?',
            confirmText: 'Chuyển phần',
            cancelText: 'Ở lại nghe tiếp',
            type: 'warning',
        })
    }, [showConfirm])

    const handleNavigateQuestion = useCallback(
        async (qNum: number) => {
            let targetId: string | undefined
            let foundSectionIdx = -1
            let foundPartIdx = -1

            sections.forEach((section, sIdx) => {
                section.parts.forEach((part, pIdx) => {
                    part.questionGroups.forEach((group) => {
                        group.questions.forEach((q) => {
                            if (q.globalNumber === qNum) {
                                targetId = q.id
                                foundSectionIdx = sIdx
                                foundPartIdx = pIdx
                            }
                        })
                    })
                })
            })

            const isSwitchingLocation =
                foundSectionIdx !== -1 &&
                (foundSectionIdx !== currentSectionIndex ||
                    foundPartIdx !== currentPartIndex)

            if (isSwitchingLocation) {
                const ok = await confirmAudioSwitchIfPlaying()
                if (!ok) return
                setCurrentSectionIndex(foundSectionIdx)
                setCurrentPartIndex(foundPartIdx)
            }

            setCurrentQuestionNumber(qNum)

            setTimeout(() => {
                const el = targetId
                    ? questionElementRefs.current.get(targetId)
                    : null
                el?.scrollIntoView({ behavior: 'smooth', block: 'center' })
            }, 100)
        },
        [
            sections,
            currentSectionIndex,
            currentPartIndex,
            confirmAudioSwitchIfPlaying,
        ]
    )

    const handleFinalSubmit = useCallback(async () => {
        const hasSpeaking = sections.some(
            (s) => s.skillArea === SkillArea.SPEAKING
        )

        // Validate Speaking is saved
        if (hasSpeaking && !speakingResults) {
            await showConfirm(
                'You have not saved your Speaking recordings. Please save them before submitting the test.'
            )
            return
        }

        const confirmed = await showConfirm({
            title: 'Submit Test',
            message: '',
            confirmText: 'Confirm Submit',
            cancelText: 'Continue Test',
            renderConfirm: () => (
                <SubmitConfirmationDialog
                    answers={answers}
                    sections={sections}
                    speakingResults={speakingResults}
                />
            ),
        })

        if (!confirmed) return

        await submit(answers)
    }, [answers, sections, speakingResults, submit, showConfirm])

    const handleToggleReview = useCallback((num: number) => {
        setReviewedQuestions((prev) => {
            const next = new Set(prev)
            if (next.has(num)) {
                next.delete(num)
            } else {
                next.add(num)
            }
            return next
        })
    }, [])

    const handleSectionChange = useCallback(
        async (index: number) => {
            if (index === currentSectionIndex) return
            const ok = await confirmAudioSwitchIfPlaying()
            if (!ok) return
            setCurrentSectionIndex(index)
            setCurrentPartIndex(0)

            const firstQuestion =
                sections[index]?.parts[0]?.questionGroups[0]?.questions[0]
            if (firstQuestion) {
                setCurrentQuestionNumber(firstQuestion.globalNumber)
            }
        },
        [sections, currentSectionIndex, confirmAudioSwitchIfPlaying]
    )

    const handlePartChange = useCallback(
        async (index: number) => {
            if (index === currentPartIndex) return
            const ok = await confirmAudioSwitchIfPlaying()
            if (!ok) return
            setCurrentPartIndex(index)

            const currentSection = sections[currentSectionIndex]
            const firstQuestion =
                currentSection?.parts[index]?.questionGroups[0]?.questions[0]
            if (firstQuestion) {
                setCurrentQuestionNumber(firstQuestion.globalNumber)
            }
        },
        [
            sections,
            currentSectionIndex,
            currentPartIndex,
            confirmAudioSwitchIfPlaying,
        ]
    )

    const handleSpeakingProgress = useCallback(
        (results: BatchSubmitSpeakingResponse) => {
            setSpeakingResults(results)
            if (attemptId) {
                localStorage.setItem(
                    `speakingResults_${attemptId}`,
                    JSON.stringify(results)
                )
            }
        },
        [attemptId]
    )

    // --- RENDER SECTION VIEW ---
    const renderSectionView = () => {
        const currentSection = sections[currentSectionIndex]
        if (!currentSection) return null

        const currentPart = currentSection.parts[currentPartIndex]
        if (!currentPart) return null

        const commonProps = {
            section: currentSection,
            answers,
            onAnswerChange,
            registerRef: (id: string, el: HTMLElement | null) =>
                el
                    ? questionElementRefs.current.set(id, el)
                    : questionElementRefs.current.delete(id),
            attemptId: attemptId!,
            testId: testId!,
            reviewed: reviewedQuestions,
            onToggleReview: handleToggleReview,
        }

        const queryMode = searchParams.get('mode')
        const isAssignedOrFormalExam =
            Boolean(test?.classId) ||
            test?.testType === TestType.FINAL ||
            test?.testType === TestType.MIDTERM ||
            test?.testType === TestType.PLACEMENT ||
            test?.testType === TestType.ASSESSMENT
        const defaultStrictExam =
            queryMode === 'practice'
                ? false
                : queryMode === 'exam'
                  ? true
                  : isAssignedOrFormalExam
        const isStrictExam =
            modeOverride === 'practice'
                ? false
                : modeOverride === 'exam'
                  ? true
                  : defaultStrictExam
        const canToggleExamMode = !test?.classId

        switch (currentSection.skillArea) {
            case SkillArea.LISTENING:
                return (
                    <ListeningSectionView
                        {...commonProps}
                        clearHighlightsRef={clearHighlightsRef}
                        partIndex={currentPartIndex}
                        onPartChange={handlePartChange}
                        isExamMode={isStrictExam}
                        canToggleExamMode={canToggleExamMode}
                        onToggleExamMode={(strict) =>
                            setModeOverride(strict ? 'exam' : 'practice')
                        }
                        onAudioPlayingChange={(playing) => {
                            isListeningAudioPlayingRef.current = playing
                        }}
                    />
                )

            case SkillArea.READING:
                return (
                    <ReadingSectionView
                        {...commonProps}
                        clearHighlightsRef={clearHighlightsRef}
                        partIndex={currentPartIndex}
                        isExamMode={isStrictExam}
                    />
                )

            case SkillArea.WRITING:
                return (
                    <WritingSectionView
                        {...commonProps}
                        partIndex={currentPartIndex}
                        onPartChange={handlePartChange}
                    />
                )

            case SkillArea.SPEAKING:
                return (
                    <SpeakingSectionView
                        {...commonProps}
                        partIndex={currentPartIndex}
                        onSpeakingProgress={handleSpeakingProgress}
                    />
                )

            default:
                return (
                    <div className={s.errorContainer}>
                        <p>
                            Unsupported skill area: {currentSection.skillArea}
                        </p>
                    </div>
                )
        }
    }

    // --- LOADING STATE ---
    if (isLoading) {
        return (
            <div className={s.loadingContainer}>
                <div className={s.loadingSpinner}></div>
                <p>Loading test...</p>
            </div>
        )
    }

    // --- ERROR STATE ---
    if (!test || !sections.length) {
        return (
            <div className={s.errorContainer}>
                <p>No test data available</p>
            </div>
        )
    }

    const currentSection = sections[currentSectionIndex]
    const skillName = currentSection?.skillArea || test.title

    const skillIcons: Record<SkillArea, React.ReactNode> = {
        [SkillArea.LISTENING]: <img src={HeadphoneIcon} width={18} alt="" />,
        [SkillArea.READING]: <img src={BookOpenIcon} width={18} alt="" />,
        [SkillArea.WRITING]: <img src={PenIcon} width={18} alt="" />,
        [SkillArea.SPEAKING]: <img src={MicrophoneIcon} width={18} alt="" />,
        [SkillArea.GRAMMAR]: <img src={FileIcon} width={18} alt="" />,
        [SkillArea.VOCABULARY]: <img src={FileIcon} width={18} alt="" />,
        [SkillArea.PRONUNCIATION]: <img src={FileIcon} width={18} alt="" />,
    }

    // --- MAIN RENDER ---
    return (
        <div className={`${s.pageWrapper} lightMode`}>
            <TestHeader
                skillName={`IELTS ${skillName}`}
                icon={
                    skillIcons[currentSection?.skillArea as SkillArea] || (
                        <img src={FileIcon} width={18} alt="" />
                    )
                }
                timeLeft={timeLeft}
                formattedTime={formattedTime}
                isLowTime={isLowTime}
                onPauseExit={handlePauseExit}
            />

            <div className={s.contentWrapper}>{renderSectionView()}</div>

            <TestFooter
                sections={sections}
                currentIndex={currentSectionIndex}
                onSectionChange={handleSectionChange}
                currentPartIndex={currentPartIndex}
                onPartChange={handlePartChange}
                currentQNum={currentQuestionNumber}
                reviewed={reviewedQuestions}
                answers={answers}
                onNav={handleNavigateQuestion}
                onToggleReview={handleToggleReview}
                onSubmit={handleFinalSubmit}
                isSubmitting={isSubmitting}
                hideReviewButton={
                    currentSection?.skillArea === SkillArea.SPEAKING ||
                    currentSection?.skillArea === SkillArea.WRITING
                }
            />

            <ExamSessionModal
                isOpen={isExitModalOpen}
                tone="warning"
                badgeText="Test in progress"
                title="Leave this test session?"
                primaryLabel="Stay & Continue"
                onPrimary={cancelExit}
                secondaryLabel="Leave Test"
                onSecondary={confirmExit}
                onDismiss={cancelExit}
            >
                <p>
                    Your entered answers are automatically saved, but the test
                    countdown timer will keep running. Are you sure you want to
                    leave the test room now?
                </p>
            </ExamSessionModal>
        </div>
    )
}
