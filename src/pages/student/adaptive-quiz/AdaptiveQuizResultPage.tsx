import React, { useEffect, useState } from 'react'
import { useParams, useNavigate, Link } from 'react-router-dom'
import { adaptiveQuizApi } from '@/lib/adaptive-quiz'
import { createFlashcardFromMistake } from '@/lib/flashcard'
import type {
    AdaptiveSession,
    SessionResponseDetail,
} from '@/types/adaptive-quiz'
import { AbilityHistoryChart } from '@/components/feature/adaptive-quiz/AbilityHistoryChart'
import { ItemCharacteristicCurve } from '@/components/feature/adaptive-quiz/ItemCharacteristicCurve'
import {
    SparklesIcon,
    ArrowRightIcon,
    ActivityIcon,
    LoaderIcon,
    TargetIcon,
} from '@/components/feature/adaptive-quiz/AdaptiveIcons'
import { AdaptiveHelpButton } from '@/components/feature/adaptive-quiz/AdaptiveExplanationModal'
import styles from './AdaptiveQuizResultPage.module.css'

const SKILL_LABELS: Record<string, string> = {
    reading: 'Reading',
    listening: 'Listening',
    grammar: 'Grammar',
    vocabulary: 'Vocabulary',
    mixed: 'Tổng hợp 4 kỹ năng',
}

export const AdaptiveQuizResultPage: React.FC = () => {
    const { id: sessionId } = useParams<{ id: string }>()
    const navigate = useNavigate()

    const [session, setSession] = useState<AdaptiveSession | null>(null)
    const [responses, setResponses] = useState<SessionResponseDetail[]>([])
    const [isLoading, setIsLoading] = useState<boolean>(true)
    const [savingRespId, setSavingRespId] = useState<string | null>(null)
    const [savedFlashcardIds, setSavedFlashcardIds] = useState<
        Record<string, string>
    >({})
    const [saveCardError, setSaveCardError] = useState<string>('')

    const handleSaveWrongToFlashcard = async (resp: SessionResponseDetail) => {
        if (savingRespId) return
        setSavingRespId(resp.id)
        setSaveCardError('')
        try {
            const res = await createFlashcardFromMistake({
                mistake_id: resp.mistake_id ?? undefined,
                question_id: resp.question_id,
                skill: resp.skill_area ?? undefined,
                word:
                    resp.correct_answer ||
                    resp.question_title ||
                    `Câu #${resp.item_position}`,
                definition_vi:
                    resp.explanation ||
                    (resp.correct_answer
                        ? `Đáp án đúng: ${resp.correct_answer}`
                        : undefined),
                example_sentence: resp.question_text ?? undefined,
            })
            setSavedFlashcardIds((prev) => ({
                ...prev,
                [resp.id]: res.card_id,
            }))
        } catch (err) {
            setSaveCardError(
                err instanceof Error
                    ? err.message
                    : 'Không thể lưu câu sai thành Flashcard.'
            )
        } finally {
            setSavingRespId(null)
        }
    }

    useEffect(() => {
        if (!sessionId) return

        const fetchResults = async () => {
            try {
                const [sessionData, responseList] = await Promise.all([
                    adaptiveQuizApi.getSession(sessionId),
                    adaptiveQuizApi
                        .getSessionResponses(sessionId)
                        .catch(() => []),
                ])
                setSession(sessionData)
                setResponses(responseList)
            } catch (err) {
                console.error('Failed to load session results', err)
            } finally {
                setIsLoading(false)
            }
        }

        fetchResults()
    }, [sessionId])

    if (isLoading || !session) {
        return (
            <div className={styles.loadingWrap}>
                <LoaderIcon size={36} />
                <span className={styles.loadingText}>
                    Đang tính toán và tải báo cáo năng lực...
                </span>
            </div>
        )
    }

    const correctCount = responses.filter((r) => r.is_correct).length
    const totalCount = responses.length || session.items_administered
    const accuracyPercent =
        totalCount > 0 ? Math.round((correctCount / totalCount) * 100) : 0
    const finalTheta = session.theta_final ?? session.theta_current
    const finalSE = session.se_final ?? session.se_current
    const purpose = session.purpose || 'practice'
    const report = session.report || null
    const hasResponses =
        totalCount > 0 &&
        session.status !== 'expired' &&
        !report?.insufficient_data
    const breakdownEntries = Object.entries(
        session.skill_breakdown || report?.skill_breakdown || {}
    )

    // Enrich history with per-item difficulty b from responses or theta_history
    const bByPos = new Map<number, number>()
    responses.forEach((r) => bByPos.set(r.item_position, r.irt_b_used))

    const historyData = (session.theta_history || []).map((h, idx) => {
        const pos = h.item_position || idx + 1
        return {
            item_sequence: pos,
            theta_after: h.theta,
            se_after: h.se,
            is_correct: h.is_correct,
            b: typeof h.b === 'number' ? h.b : (bByPos.get(pos) ?? null),
            skill_area: h.skill_area ?? null,
        }
    })

    const headerBadge =
        purpose === 'placement'
            ? 'Kết Quả Kiểm Tra Xếp Lớp Đầu Vào'
            : purpose === 'progress_check'
              ? 'Kết Quả Kiểm Tra Tiến Độ Lớp Học'
              : 'Báo Cáo Kết Quả Đánh Giá Năng Lực'

    const headerTitle =
        purpose === 'placement'
            ? 'Định Vị Trình Độ IELTS Đầu Vào'
            : purpose === 'progress_check'
              ? 'Báo Cáo Tiến Bộ Đánh Giá Thích Ứng'
              : 'Kết Quả Đánh Giá Năng Lực IELTS'

    return (
        <div className={styles.container}>
            {/* Centered Hero Header */}
            <div className={styles.hero}>
                <div className={styles.badge}>
                    <SparklesIcon size={16} />
                    {headerBadge}
                </div>
                <h1 className={styles.title}>
                    <span>{headerTitle}</span>
                    <AdaptiveHelpButton />
                </h1>
                <p className={styles.subtitle}>
                    {hasResponses ? (
                        <>
                            Hoàn tất sau {totalCount} câu hỏi với sai số chuẩn
                            SE = {finalSE.toFixed(2)}{' '}
                            {session.stop_reason === 'se_threshold'
                                ? '(đã đạt ngưỡng tin cậy SE < 0.30 nên bài thi dừng sớm).'
                                : '.'}
                        </>
                    ) : (
                        'Phiên đánh giá kết thúc khi chưa có câu hỏi nào được trả lời nên hệ thống chưa thể ước lượng Band IELTS.'
                    )}
                </p>
            </div>

            {/* KPI Score Cards */}
            <div className={styles.scoreBanner}>
                <div className={styles.scoreCard}>
                    <span className={styles.scoreLabel}>
                        Ước Lượng IELTS Band
                    </span>
                    <span
                        className={`${styles.scoreVal} ${styles.bandPrimary}`}
                    >
                        {hasResponses && session.estimated_band
                            ? session.estimated_band.toFixed(1)
                            : '--'}
                    </span>
                    <span className={styles.scoreSub}>
                        {!hasResponses
                            ? 'Chưa đủ dữ liệu ước lượng'
                            : session.estimated_band &&
                                session.estimated_band >= 7.0
                              ? 'Trình độ Cao Cấp (C1/C2)'
                              : session.estimated_band &&
                                  session.estimated_band >= 5.5
                                ? 'Trình độ Trung Cấp (B2)'
                                : 'Trình độ Cơ Bản (A2/B1)'}
                    </span>
                </div>

                {hasResponses &&
                purpose === 'progress_check' &&
                report &&
                report.prior_band !== null &&
                report.prior_band !== undefined ? (
                    <div className={styles.scoreCard}>
                        <span className={styles.scoreLabel}>
                            So Với Lần Trước
                        </span>
                        <span
                            className={`${styles.scoreVal} ${
                                (report.delta_theta ?? 0) >= 0
                                    ? styles.deltaPositive
                                    : styles.deltaNegative
                            }`}
                        >
                            {(report.delta_theta ?? 0) >= 0 ? '+' : ''}
                            {(report.delta_theta ?? 0).toFixed(2)} θ
                        </span>
                        <span className={styles.scoreSub}>
                            Band trước: {report.prior_band.toFixed(1)}
                        </span>
                    </div>
                ) : (
                    <div className={styles.scoreCard}>
                        <span className={styles.scoreLabel}>
                            Điểm Năng Lực Tổng Hợp (θ̂)
                        </span>
                        <span
                            className={`${styles.scoreVal} ${styles.bandGreen}`}
                        >
                            {hasResponses
                                ? finalTheta > 0
                                    ? `+${finalTheta.toFixed(2)}`
                                    : finalTheta.toFixed(2)
                                : '--'}
                        </span>
                        <span className={styles.scoreSub}>
                            {hasResponses
                                ? 'Thang năng lực [-4.0, +4.0]'
                                : 'Cần ít nhất 1 câu trả lời'}
                        </span>
                    </div>
                )}

                <div className={styles.scoreCard}>
                    <span className={styles.scoreLabel}>
                        Tỷ Lệ Trả Lời Đúng
                    </span>
                    <span className={`${styles.scoreVal} ${styles.bandAccent}`}>
                        {hasResponses ? `${accuracyPercent}%` : '--'}
                    </span>
                    <span className={styles.scoreSub}>
                        {hasResponses
                            ? `${correctCount}/${totalCount} câu đúng`
                            : '0/0 câu đã trả lời'}
                    </span>
                </div>

                <div className={styles.scoreCard}>
                    <span className={styles.scoreLabel}>Sai Số Chuẩn (SE)</span>
                    <span className={`${styles.scoreVal} ${styles.seValue}`}>
                        &plusmn;{finalSE.toFixed(2)}
                    </span>
                    <span className={styles.scoreSub}>
                        {!hasResponses
                            ? 'Phiên đã hủy — không tính vào lịch sử Band'
                            : session.stop_reason === 'se_threshold'
                              ? 'Dừng sớm — đạt SE < 0.30'
                              : 'Hoàn thành phiên đánh giá'}
                    </span>
                </div>
            </div>

            {/* Placement: Skill Breakdown + Suggested Course */}
            {(purpose === 'placement' || breakdownEntries.length > 1) &&
                breakdownEntries.length > 0 && (
                    <div className={styles.glassSection}>
                        <h3 className={styles.sectionTitle}>
                            <TargetIcon size={18} />
                            Phân Tích Năng Lực Theo Từng Kỹ Năng
                        </h3>
                        <div className={styles.skillGrid}>
                            {breakdownEntries.map(([skill, entry]) => {
                                const pct = Math.max(
                                    8,
                                    Math.min(100, (entry.band / 9) * 100)
                                )
                                return (
                                    <div
                                        key={skill}
                                        className={styles.skillCard}
                                    >
                                        <div className={styles.skillHeader}>
                                            <span>
                                                {SKILL_LABELS[skill] || skill}
                                            </span>
                                            <span className={styles.skillBand}>
                                                Band {entry.band.toFixed(1)}
                                            </span>
                                        </div>
                                        <div className={styles.skillTrack}>
                                            <div
                                                className={styles.skillFill}
                                                style={{ width: `${pct}%` }}
                                            />
                                        </div>
                                        <div className={styles.skillMeta}>
                                            {entry.n} câu · θ ={' '}
                                            {entry.theta >= 0 ? '+' : ''}
                                            {entry.theta.toFixed(2)} (±
                                            {entry.se.toFixed(2)})
                                        </div>
                                    </div>
                                )
                            })}
                        </div>

                        {purpose === 'placement' &&
                            report?.suggested_course && (
                                <div className={styles.courseBanner}>
                                    <div>
                                        <div className={styles.courseEyebrow}>
                                            Khóa Học Đề Xuất Dựa Trên Kết Quả
                                            Xếp Lớp
                                        </div>
                                        <div className={styles.courseName}>
                                            {report.suggested_course.name}
                                        </div>
                                        {report.suggested_course
                                            .description && (
                                            <div className={styles.courseDesc}>
                                                {
                                                    report.suggested_course
                                                        .description
                                                }
                                            </div>
                                        )}
                                    </div>
                                    <Link
                                        to="/student/roadmap"
                                        className={styles.primaryBtn}
                                    >
                                        Xem lộ trình học tập
                                        <ArrowRightIcon size={16} />
                                    </Link>
                                </div>
                            )}
                    </div>
                )}

            {/* Ability Convergence & SE Charts (or insufficient data notice) */}
            {hasResponses ? (
                <div className={styles.section}>
                    <AbilityHistoryChart history={historyData} targetSE={0.3} />
                </div>
            ) : (
                <div className={styles.glassSection}>
                    <h3 className={styles.sectionTitle}>
                        <TargetIcon size={18} />
                        Chưa có dữ liệu để phân tích năng lực
                    </h3>
                    <p className={styles.courseDesc}>
                        {report?.reason ||
                            'Bạn đã thoát hoặc kết thúc phiên trước khi trả lời câu hỏi đầu tiên. Hệ thống không ghi nhận điểm Band 6.5 mặc định, không tính lượt thi này vào giới hạn chờ 30 ngày và không cộng XP.'}
                    </p>
                    <div style={{ marginTop: 16 }}>
                        <Link
                            to={
                                purpose === 'placement'
                                    ? '/student/placement-test'
                                    : '/student/assessments'
                            }
                            className={styles.primaryBtn}
                        >
                            Bắt đầu đánh giá lại
                            <ArrowRightIcon size={16} />
                        </Link>
                    </div>
                </div>
            )}

            {/* Wrong CAT Answers -> 1-Click Flashcard */}
            {responses.some((r) => !r.is_correct) && (
                <div className={styles.glassSection}>
                    <h3 className={styles.sectionTitle}>
                        <TargetIcon size={18} />
                        Câu làm sai cần ôn lại
                    </h3>
                    {saveCardError && (
                        <p role="alert" className={styles.saveError}>
                            {saveCardError}
                        </p>
                    )}
                    <div className={styles.wrongList}>
                        {responses
                            .filter((r) => !r.is_correct)
                            .map((resp) => {
                                const alreadySaved = Boolean(
                                    resp.flashcard_id ||
                                    savedFlashcardIds[resp.id]
                                )
                                return (
                                    <div
                                        key={`wrong-${resp.id}`}
                                        className={styles.wrongCard}
                                    >
                                        <div className={styles.wrongBody}>
                                            <div className={styles.wrongTitle}>
                                                Câu #{resp.item_position}:{' '}
                                                {resp.question_title ||
                                                    'Câu hỏi'}
                                            </div>
                                            {resp.question_text && (
                                                <div
                                                    className={
                                                        styles.wrongQuestion
                                                    }
                                                >
                                                    {resp.question_text}
                                                </div>
                                            )}
                                            {resp.correct_answer && (
                                                <div
                                                    className={
                                                        styles.wrongAnswer
                                                    }
                                                >
                                                    Đáp án đúng:{' '}
                                                    <strong>
                                                        {resp.correct_answer}
                                                    </strong>
                                                </div>
                                            )}
                                        </div>
                                        {alreadySaved ? (
                                            <span className={styles.savedBadge}>
                                                Đã lưu Flashcard
                                            </span>
                                        ) : (
                                            <button
                                                type="button"
                                                className={styles.secondaryBtn}
                                                disabled={
                                                    savingRespId === resp.id
                                                }
                                                onClick={() =>
                                                    void handleSaveWrongToFlashcard(
                                                        resp
                                                    )
                                                }
                                            >
                                                {savingRespId === resp.id
                                                    ? 'Đang lưu...'
                                                    : 'Lưu thành Flashcard ôn tập'}
                                            </button>
                                        )}
                                    </div>
                                )
                            })}
                    </div>
                </div>
            )}

            {/* Item Characteristic Curves (ICC) */}
            {responses.length > 0 && (
                <div className={styles.section}>
                    <h3 className={styles.sectionTitle}>
                        <ActivityIcon size={20} />
                        Phân Tích Đường Cong Đặc Trưng Câu Hỏi (ICC)
                    </h3>
                    <div className={styles.iccGrid}>
                        {responses.map((resp) => (
                            <ItemCharacteristicCurve
                                key={resp.id}
                                title={
                                    resp.question_title ||
                                    `Câu hỏi #${resp.item_position}`
                                }
                                a={resp.irt_a_used}
                                b={resp.irt_b_used}
                                c={resp.irt_c_used}
                                isCorrect={resp.is_correct}
                                thetaFinal={finalTheta}
                            />
                        ))}
                    </div>
                </div>
            )}

            {/* Action Buttons */}
            <div className={styles.actionRow}>
                <Link to="/student/assessments" className={styles.secondaryBtn}>
                    Quay lại Đánh giá năng lực
                </Link>
                {purpose === 'placement' ? (
                    <Link to="/student/roadmap" className={styles.primaryBtn}>
                        Mở lộ trình cá nhân
                        <ArrowRightIcon size={16} />
                    </Link>
                ) : (
                    <button
                        type="button"
                        className={styles.primaryBtn}
                        onClick={() => navigate('/student/assessments')}
                    >
                        Đánh giá kỹ năng khác
                        <ArrowRightIcon size={16} />
                    </button>
                )}
            </div>
        </div>
    )
}

export default AdaptiveQuizResultPage
