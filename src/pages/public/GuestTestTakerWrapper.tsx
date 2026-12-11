import { useEffect, useState, useRef, useCallback } from 'react'
import { useParams, useNavigate } from 'react-router-dom'
import s from '../student/exam/do/TestTakerWrapper.module.css'

import { testApi } from '@/lib/test'
import {
    type BatchSubmitSpeakingResponse,
    type Test,
    SkillArea,
    TestType,
} from '@/types/test.types'
import { enhanceTestWithQuestionNumbers } from '@/utils/examHelpers'

// Hooks
// Hooks
import { useGuestSession } from '@/stores/guestSession.store'
import { useTestTimer } from '@/hooks/useTestTimer'
import { useAnswerManager } from '@/hooks/useAnswerManager'
import { useTestSubmit } from '@/hooks/useTestSubmit'
import { useDialog } from '@/hooks/useDialog'
import { useExamExitGuard } from '@/hooks/useExamExitGuard'
import { useForceLightExamTheme } from '@/hooks/useForceLightExamTheme'
import { clearGuestActiveAttempt } from '@/lib/activeExamSession'

// Shared Components
import { TestHeader } from '@/components/feature/exams/shared/TextHeader'
import { TestFooter } from '@/components/feature/exams/shared/TextFooter'
import { ExamSessionModal } from '@/components/feature/exams/shared/ExamSessionModal'

// Section Views
import ListeningSectionView from '../student/exam/do/views/ListeningSectionView'
import ReadingSectionView from '../student/exam/do/views/ReadingSectionView'
import WritingSectionView from '../student/exam/do/views/WritingSectionView'
import SpeakingSectionView from '../student/exam/do/views/SpeakingSectionView'

// Confirmation Dialog
import { SubmitConfirmationDialog } from '../student/exam/do/SubmitConfirmationDialog'

// Types
import type { EnhancedSection } from '../student/exam/QuestionGroupRenderer'

// SVG Icons
import HeadphoneIcon from '@/assets/Headphone.svg'
import BookOpenIcon from '@/assets/Book Open.svg'
import PenIcon from '@/assets/Pen.svg'
import MicrophoneIcon from '@/assets/Microphone.svg'
import FileIcon from '@/assets/File.svg'

// ============================================
// MAIN WRAPPER COMPONENT
// ============================================
export default function GuestTestTakerWrapper() {
    useForceLightExamTheme()
    const { testId, attemptId } = useParams<{
        testId: string
        attemptId: string
    }>()
    const navigate = useNavigate()
    const { getGuestSessionId } = useGuestSession()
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

    // Refs for question navigation & highlights
    const questionElementRefs = useRef<Map<string, HTMLElement | null>>(
        new Map()
    )
    const clearHighlightsRef = useRef<(() => void) | null>(null)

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
        fallbackExitPath: '/public/tests',
        sessionKey: attemptId,
        onBeforeExit: saveAnswersNow,
    })

    const { submit, isSubmitting } = useTestSubmit({
        attemptId: attemptId || '',
        guestSessionId: getGuestSessionId(),
        onSuccess: () => {
            clearHighlightsRef.current?.()
            clearAnswers()
            clearGuestActiveAttempt(attemptId)
            markNavigationAllowed()
            setTestFinished(true)
            navigate(`/public/tests/results/${attemptId}`)
        },
    })

    const { timeLeft, formattedTime, isLowTime } = useTestTimer({
        startTime,
        timeLimitMinutes: test?.timeLimitMinutes || null,
        onTimeout: () => {
            clearGuestActiveAttempt(attemptId)
            markNavigationAllowed()
            setTestFinished(true)
            submit(answers)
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
                const testData = await testApi.getPublicTest(testId)
                setTest(testData)

                const enhanced = enhanceTestWithQuestionNumbers(testData)
                setSections(enhanced.sections)

                const attemptDataStr =
                    localStorage.getItem(`guest_attempt_${attemptId}`) ||
                    localStorage.getItem(`attempt_${attemptId}`)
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

    // --- HANDLERS ---
    const onAnswerChange = useCallback(
        (id: string, val: Parameters<typeof handleAnswerChange>[1]) => {
            if (testFinished) return
            handleAnswerChange(id, val)
        },
        [testFinished, handleAnswerChange]
    )

    const handleNavigateQuestion = useCallback(
        (qNum: number) => {
            setCurrentQuestionNumber(qNum)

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

            if (foundSectionIdx !== -1) {
                setCurrentSectionIndex(foundSectionIdx)
                setCurrentPartIndex(foundPartIdx)
            }

            setTimeout(() => {
                const el = targetId
                    ? questionElementRefs.current.get(targetId)
                    : null
                el?.scrollIntoView({ behavior: 'smooth', block: 'center' })
            }, 100)
        },
        [sections]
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
            title: 'Nộp bài kiểm tra',
            message: '',
            confirmText: 'Xác nhận nộp bài',
            cancelText: 'Tiếp tục làm bài',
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
        (index: number) => {
            setCurrentSectionIndex(index)
            setCurrentPartIndex(0)

            const firstQuestion =
                sections[index]?.parts[0]?.questionGroups[0]?.questions[0]
            if (firstQuestion) {
                setCurrentQuestionNumber(firstQuestion.globalNumber)
            }
        },
        [sections]
    )

    const handlePartChange = useCallback(
        (index: number) => {
            setCurrentPartIndex(index)

            const currentSection = sections[currentSectionIndex]
            const firstQuestion =
                currentSection?.parts[index]?.questionGroups[0]?.questions[0]
            if (firstQuestion) {
                setCurrentQuestionNumber(firstQuestion.globalNumber)
            }
        },
        [sections, currentSectionIndex]
    )

    const handleSpeakingProgress = useCallback(
        (results: BatchSubmitSpeakingResponse) => {
            setSpeakingResults(results)
        },
        []
    )

    // --- RENDER SECTION VIEW ---
    const renderSectionView = () => {
        const currentSection = sections[currentSectionIndex]
        if (!currentSection) return null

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

        const isStrictExam = test?.testType !== TestType.PRACTICE

        switch (currentSection.skillArea) {
            case SkillArea.LISTENING:
                return (
                    <ListeningSectionView
                        {...commonProps}
                        clearHighlightsRef={clearHighlightsRef}
                        partIndex={currentPartIndex}
                        onPartChange={handlePartChange}
                        isExamMode={isStrictExam}
                    />
                )

            case SkillArea.READING:
                return (
                    <ReadingSectionView
                        {...commonProps}
                        clearHighlightsRef={clearHighlightsRef}
                        partIndex={currentPartIndex}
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
                badgeText="Đang trong thời gian làm bài"
                title="Bạn có thật sự muốn thoát bài kiểm tra?"
                primaryLabel="Ở lại làm tiếp"
                onPrimary={cancelExit}
                secondaryLabel="Thoát phòng thi"
                onSecondary={confirmExit}
                onDismiss={cancelExit}
            >
                <p>
                    Các câu trả lời bạn đã điền được tự động lưu tạm, nhưng đồng
                    hồ đếm ngược của bài thi vẫn tiếp tục chạy. Bạn có chắc chắn
                    muốn rời khỏi phòng thi lúc này?
                </p>
            </ExamSessionModal>
        </div>
    )
}
