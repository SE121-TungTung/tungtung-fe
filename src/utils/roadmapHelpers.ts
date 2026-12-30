import type { RoadmapSignalsSnapshot, RoadmapUnit } from '@/lib/roadmap'

export interface StageGroup {
    stageNumber: number
    stageTitle: string
    units: RoadmapUnit[]
    completedCount: number
    isUnlocked: boolean
}

export interface SignalExplainCard {
    key: string
    label: string
    value: string
    detail: string
    active: boolean
}

export function groupUnitsByStage(units: RoadmapUnit[]): StageGroup[] {
    const map = new Map<number, StageGroup>()
    const sorted = [...units].sort((a, b) => a.unit_order - b.unit_order)

    for (const unit of sorted) {
        const existing = map.get(unit.stage_number)
        if (!existing) {
            map.set(unit.stage_number, {
                stageNumber: unit.stage_number,
                stageTitle: unit.stage_title,
                units: [unit],
                completedCount: unit.status === 'completed' ? 1 : 0,
                isUnlocked: unit.status !== 'locked',
            })
        } else {
            existing.units.push(unit)
            if (unit.status === 'completed') existing.completedCount += 1
            if (unit.status !== 'locked') existing.isUnlocked = true
        }
    }

    return Array.from(map.values()).sort(
        (a, b) => a.stageNumber - b.stageNumber
    )
}

export function formatSixSignalsCards(
    signals: RoadmapSignalsSnapshot | null | undefined
): SignalExplainCard[] {
    const s = signals ?? {}
    const exam = s.exam_scores
    const pron = s.pronunciation
    const fc = s.flashcards
    const cat = s.adaptive_quiz
    const att = s.attendance
    const mis = s.mistakes

    return [
        {
            key: 'exam_scores',
            label: 'Điểm thi IELTS',
            value:
                exam?.latest_band !== null && exam?.latest_band !== undefined
                    ? `Band ${exam.latest_band.toFixed(1)}`
                    : 'Chưa có bài chấm',
            detail:
                (exam?.attempt_count ?? 0) > 0
                    ? `${exam?.attempt_count} bài thi gần đây`
                    : 'Làm bài test để đo điểm chuẩn',
            active:
                exam?.latest_band !== null && exam?.latest_band !== undefined,
        },
        {
            key: 'pronunciation',
            label: 'Phát âm AI',
            value:
                pron?.avg_score !== null && pron?.avg_score !== undefined
                    ? `${pron.avg_score.toFixed(0)}/100`
                    : 'Chưa luyện tập',
            detail:
                (pron?.practice_count ?? 0) > 0
                    ? `${pron?.practice_count} lượt ghi âm`
                    : 'Ưu tiên âm vị rõ ràng hơn',
            active: pron?.avg_score !== null && pron?.avg_score !== undefined,
        },
        {
            key: 'flashcards',
            label: 'Flashcard FSRS',
            value: `${fc?.due_today ?? 0} thẻ đến hạn`,
            detail:
                (fc?.requeue_count ?? 0) > 0
                    ? `${fc?.requeue_count} từ cần ôn lại sớm`
                    : 'Lịch ôn tự động giãn dần',
            active: (fc?.due_today ?? 0) > 0 || (fc?.avg_stability ?? 0) > 0,
        },
        {
            key: 'adaptive_quiz',
            label: 'Adaptive Quiz CAT',
            value:
                cat?.estimated_band !== null &&
                cat?.estimated_band !== undefined
                    ? `Band ${cat.estimated_band.toFixed(1)}`
                    : 'Chưa đánh giá',
            detail:
                cat?.theta !== null && cat?.theta !== undefined
                    ? `θ = ${cat.theta >= 0 ? '+' : ''}${cat.theta.toFixed(2)}`
                    : 'Làm kiểm tra xếp lớp / CAT',
            active:
                cat?.estimated_band !== null &&
                cat?.estimated_band !== undefined,
        },
        {
            key: 'attendance',
            label: 'Chuyên cần & Chuỗi ngày',
            value: `${att?.current_streak ?? 0} ngày liên tiếp`,
            detail:
                att?.attendance_rate !== null &&
                att?.attendance_rate !== undefined
                    ? `Chuyên cần lớp ${att.attendance_rate.toFixed(0)}%`
                    : 'Giữ nhịp học đều mỗi ngày',
            active:
                (att?.current_streak ?? 0) > 0 ||
                (att?.attendance_rate !== null &&
                    att?.attendance_rate !== undefined),
        },
        {
            key: 'mistakes',
            label: 'Sổ tay lỗi sai',
            value: `${mis?.unresolved_count ?? 0} câu chưa sửa`,
            detail: mis?.top_skill
                ? `Nhiều nhất: ${mis.top_skill.charAt(0).toUpperCase()}${mis.top_skill.slice(1)}`
                : 'Chưa có lỗi tồn đọng',
            active: (mis?.unresolved_count ?? 0) > 0,
        },
    ]
}

export function formatEventTimeVi(iso: string | null | undefined): string {
    if (!iso) return ''
    const d = new Date(iso)
    if (Number.isNaN(d.getTime())) return ''
    return d.toLocaleString('vi-VN', {
        hour: '2-digit',
        minute: '2-digit',
        day: '2-digit',
        month: '2-digit',
    })
}
