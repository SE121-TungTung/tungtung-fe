import React, { useId, useState } from 'react'
import s from '../TestResultPage.module.css'
import type { QuestionTypeStat } from './resultHelpers'
import { ChevronDownIcon } from './ResultIcons'

interface QuestionTypeBreakdownTableProps {
    stats: QuestionTypeStat[]
}

export const QuestionTypeBreakdownTable: React.FC<
    QuestionTypeBreakdownTableProps
> = ({ stats }) => {
    const [expanded, setExpanded] = useState(true)
    const captionId = useId()
    const panelId = useId()

    if (stats.length === 0) return null

    return (
        <section
            className={s.glassCard}
            aria-label="Phân tích theo dạng câu hỏi"
        >
            <div className={s.breakdownHeader}>
                <div>
                    <h3 className={s.breakdownTitle}>
                        Phân tích chi tiết theo dạng câu hỏi
                    </h3>
                    <p className={s.breakdownSubtitle}>
                        Nhận diện nhanh dạng bài làm tốt và dạng câu hỏi cần
                        củng cố thêm
                    </p>
                </div>
                <button
                    type="button"
                    className={s.collapseToggleBtn}
                    onClick={() => setExpanded((prev) => !prev)}
                    aria-expanded={expanded}
                    aria-controls={panelId}
                >
                    <span>{expanded ? 'Thu gọn' : 'Mở rộng'}</span>
                    <ChevronDownIcon
                        size={16}
                        className={`${s.collapseIcon} ${expanded ? s.collapseIconOpen : ''}`}
                    />
                </button>
            </div>

            {expanded && (
                <div
                    id={panelId}
                    tabIndex={0}
                    role="region"
                    aria-labelledby={captionId}
                    className={s.tableWrapper}
                >
                    <table className={s.breakdownTable}>
                        <caption id={captionId} className={s.srOnly}>
                            Bảng thống kê kết quả theo từng dạng câu hỏi
                        </caption>
                        <thead>
                            <tr>
                                <th scope="col">Loại câu hỏi</th>
                                <th scope="col">Số câu</th>
                                <th scope="col">Đúng</th>
                                <th scope="col">Sai</th>
                                <th scope="col">Bỏ qua</th>
                                <th scope="col">Chính xác</th>
                            </tr>
                        </thead>
                        <tbody>
                            {stats.map((row) => (
                                <tr
                                    key={row.questionType}
                                    className={
                                        row.isWeakest ? s.weakestRow : ''
                                    }
                                >
                                    <th scope="row">
                                        <span className={s.typeNameCell}>
                                            <span>{row.label}</span>
                                            {row.isWeakest && (
                                                <span className={s.weakBadge}>
                                                    Sai nhiều nhất
                                                </span>
                                            )}
                                        </span>
                                    </th>
                                    <td>{row.total}</td>
                                    <td>
                                        <span className={s.cellCorrect}>
                                            {row.correct}
                                        </span>
                                    </td>
                                    <td>
                                        <span className={s.cellIncorrect}>
                                            {row.incorrect}
                                        </span>
                                    </td>
                                    <td>
                                        <span className={s.cellNeutral}>
                                            {row.unanswered}
                                        </span>
                                    </td>
                                    <td>
                                        <span className={s.accuracyCell}>
                                            <span>{row.accuracyPct}%</span>
                                            <span
                                                className={s.miniBarTrack}
                                                aria-hidden="true"
                                            >
                                                <span
                                                    className={s.miniBarFill}
                                                    style={{
                                                        width: `${row.accuracyPct}%`,
                                                    }}
                                                />
                                            </span>
                                        </span>
                                    </td>
                                </tr>
                            ))}
                        </tbody>
                    </table>
                </div>
            )}
        </section>
    )
}

export default QuestionTypeBreakdownTable
