import React, { useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import {
    BarChart,
    Bar,
    XAxis,
    YAxis,
    CartesianGrid,
    Tooltip,
    ResponsiveContainer,
} from 'recharts'
import {
    downloadClassAnalyticsCsv,
    getClassAcademicInsights,
    type StudentAcademicSnapshot,
} from '@/lib/analytics'
import { ButtonPrimary } from '@/components/common/button/ButtonPrimary'
import { useDialog } from '@/hooks/useDialog'
import s from '../TeacherClassDetail.module.css'

interface ClassReportsTabProps {
    classId?: string
    attendanceStats: any
    eligibilityList: any[]
    studentStats: any[]
    totalStudents: number
    isLoading?: boolean
}

const SKILL_LABELS: Record<string, string> = {
    reading: 'Reading',
    listening: 'Listening',
    writing: 'Writing',
    speaking: 'Speaking',
    vocabulary: 'Vocabulary',
    grammar: 'Grammar',
    pronunciation: 'Pronunciation',
}

export const ClassReportsTab: React.FC<ClassReportsTabProps> = ({
    classId,
    attendanceStats,
    eligibilityList,
    studentStats,
    totalStudents,
    isLoading = false,
}) => {
    const { alert } = useDialog()
    const [selectedStudentId, setSelectedStudentId] = useState<string | null>(
        null
    )
    const [isExportingCsv, setIsExportingCsv] = useState(false)

    const handleExportClassCsv = async () => {
        if (!classId) return
        setIsExportingCsv(true)
        try {
            await downloadClassAnalyticsCsv(classId)
        } catch (err) {
            alert(
                err instanceof Error
                    ? err.message
                    : 'Không thể xuất báo cáo CSV.',
                'Thất bại'
            )
        } finally {
            setIsExportingCsv(false)
        }
    }

    const { data: insights } = useQuery({
        queryKey: ['class-academic-insights', classId],
        queryFn: () => getClassAcademicInsights(classId!),
        enabled: !!classId,
    })

    const skillChartData = ['reading', 'listening', 'writing', 'speaking'].map(
        (sk) => ({
            skill: SKILL_LABELS[sk] ?? sk,
            score: insights?.skill_averages?.[sk] ?? 0,
        })
    )

    const mistakesChartData = (insights?.mistakes_by_skill ?? []).map((m) => ({
        skill: SKILL_LABELS[m.skill] ?? m.skill,
        unresolved: m.unresolved,
        total: m.total,
    }))

    const selectedStudentSnapshot: StudentAcademicSnapshot | undefined =
        insights?.students.find((st) => st.student_id === selectedStudentId)
    if (isLoading) {
        return (
            <div
                style={{
                    width: '100%',
                    textAlign: 'left',
                    display: 'flex',
                    flexDirection: 'column',
                    gap: '24px',
                }}
            >
                {/* Skeleton stat cards */}
                <div className={s.statsGrid}>
                    {[0, 1, 2].map((i) => (
                        <div
                            key={i}
                            className={s.statCard}
                            style={{ minHeight: '100px' }}
                        >
                            <div
                                className={`${s.skeleton}`}
                                style={{
                                    width: '120px',
                                    height: '12px',
                                    borderRadius: '4px',
                                }}
                            />
                            <div
                                className={`${s.skeleton}`}
                                style={{
                                    width: '80px',
                                    height: '28px',
                                    marginTop: '12px',
                                    borderRadius: '6px',
                                }}
                            />
                            <div
                                className={`${s.skeleton}`}
                                style={{
                                    width: '180px',
                                    height: '12px',
                                    marginTop: '10px',
                                    borderRadius: '4px',
                                }}
                            />
                        </div>
                    ))}
                </div>
                {/* Skeleton chart + at-risk */}
                <div
                    style={{
                        display: 'grid',
                        gridTemplateColumns: '2fr 1fr',
                        gap: '24px',
                    }}
                >
                    <div className={s.card}>
                        <div
                            className={`${s.skeleton}`}
                            style={{
                                width: '260px',
                                height: '18px',
                                borderRadius: '6px',
                            }}
                        />
                        <div
                            className={`${s.skeleton}`}
                            style={{
                                width: '100%',
                                height: '180px',
                                marginTop: '20px',
                                borderRadius: '8px',
                            }}
                        />
                    </div>
                    <div className={s.card}>
                        <div
                            className={`${s.skeleton}`}
                            style={{
                                width: '200px',
                                height: '18px',
                                borderRadius: '6px',
                            }}
                        />
                        <div
                            style={{
                                display: 'flex',
                                flexDirection: 'column',
                                gap: '12px',
                                marginTop: '16px',
                            }}
                        >
                            {[0, 1, 2].map((i) => (
                                <div
                                    key={i}
                                    className={`${s.skeleton}`}
                                    style={{
                                        width: '100%',
                                        height: '50px',
                                        borderRadius: '8px',
                                    }}
                                />
                            ))}
                        </div>
                    </div>
                </div>
                {/* Skeleton table */}
                <div className={s.card}>
                    <div
                        className={`${s.skeleton}`}
                        style={{
                            width: '300px',
                            height: '18px',
                            borderRadius: '6px',
                        }}
                    />
                    <div
                        style={{
                            marginTop: '16px',
                            display: 'flex',
                            flexDirection: 'column',
                            gap: '8px',
                        }}
                    >
                        <div
                            className={`${s.skeleton}`}
                            style={{
                                width: '100%',
                                height: '40px',
                                borderRadius: '6px',
                            }}
                        />
                        {[0, 1, 2, 3, 4].map((i) => (
                            <div
                                key={i}
                                className={`${s.skeleton}`}
                                style={{
                                    width: '100%',
                                    height: '44px',
                                    borderRadius: '6px',
                                }}
                            />
                        ))}
                    </div>
                </div>
            </div>
        )
    }

    let excellentCount = 0
    let goodCount = 0
    let averageCount = 0
    let weakCount = 0

    const attendanceLookup = (studentStats || []).reduce(
        (acc: any, st: any) => {
            acc[st.student_id] = st
            return acc
        },
        {}
    )

    const studentReports = (eligibilityList || []).map((e: any) => {
        const att = attendanceLookup[e.student_id] || {}
        const finalScore = e.final_grade !== null ? Number(e.final_grade) : null

        let academicStatus = 'Chưa có điểm'
        if (finalScore !== null) {
            if (finalScore >= 8.5) {
                excellentCount++
                academicStatus = 'Xuất sắc'
            } else if (finalScore >= 7.0) {
                goodCount++
                academicStatus = 'Khá'
            } else if (finalScore >= 5.0) {
                averageCount++
                academicStatus = 'Trung bình'
            } else {
                weakCount++
                academicStatus = 'Yếu'
            }
        }

        const isLowAttendance = e.attendance_rate < 80
        const isLowGrade = finalScore !== null && finalScore < 7.0
        const isAtRisk = isLowAttendance || isLowGrade

        return {
            ...e,
            present: att.present_count ?? 0,
            absent: att.absent_count ?? 0,
            late: att.late_count ?? 0,
            excused: att.excused_count ?? 0,
            total_sessions: att.total_sessions ?? 0,
            finalScore,
            academicStatus,
            isAtRisk,
            isLowAttendance,
            isLowGrade,
        }
    })

    const atRiskStudents = studentReports.filter((st) => st.isAtRisk)
    const scoredStudentsCount = studentReports.filter(
        (st) => st.finalScore !== null
    ).length

    const getPercent = (count: number) => {
        if (scoredStudentsCount === 0) return 0
        return Math.round((count / scoredStudentsCount) * 100)
    }

    return (
        <div
            style={{
                width: '100%',
                textAlign: 'left',
                display: 'flex',
                flexDirection: 'column',
                gap: '24px',
            }}
        >
            {/* Summary Widgets Row */}
            <div className={s.statsGrid}>
                {/* Avg Attendance Widget */}
                <div className={s.statCard}>
                    <div className={s.statLabel}>Chuyên cần trung bình</div>
                    <div className={s.statValue} style={{ color: '#4f46e5' }}>
                        {attendanceStats?.average_attendance_rate
                            ? `${attendanceStats.average_attendance_rate.toFixed(1)}%`
                            : '---'}
                    </div>
                    <div
                        style={{
                            fontSize: '12px',
                            color: '#94a3b8',
                            marginTop: '6px',
                        }}
                    >
                        Trên tổng số {attendanceStats?.total_sessions_held || 0}{' '}
                        buổi học đã diễn ra
                    </div>
                </div>

                {/* Scored Students Widget */}
                <div className={s.statCard}>
                    <div className={s.statLabel}>Điểm trung bình lớp</div>
                    <div className={s.statValue} style={{ color: '#10b981' }}>
                        {scoredStudentsCount > 0
                            ? `${(
                                  studentReports.reduce(
                                      (sum, st) => sum + (st.finalScore || 0),
                                      0
                                  ) / scoredStudentsCount
                              ).toFixed(1)} / 10`
                            : '---'}
                    </div>
                    <div
                        style={{
                            fontSize: '12px',
                            color: '#94a3b8',
                            marginTop: '6px',
                        }}
                    >
                        {scoredStudentsCount} / {totalStudents} học viên đã có
                        điểm
                    </div>
                </div>

                {/* At-Risk Widget */}
                <div
                    className={s.statCard}
                    style={{
                        borderColor: '#fee2e2',
                        background: '#fffefc',
                    }}
                >
                    <div className={s.statLabel} style={{ color: '#991b1b' }}>
                        Học viên cần lưu ý (At-Risk)
                    </div>
                    <div className={s.statValue} style={{ color: '#ef4444' }}>
                        {atRiskStudents.length} / {totalStudents}
                    </div>
                    <div
                        style={{
                            fontSize: '12px',
                            color: '#ef4444',
                            marginTop: '6px',
                            fontWeight: '500',
                        }}
                    >
                        Tỷ lệ chuyên cần dưới 80% hoặc điểm dưới 7.0
                    </div>
                </div>
            </div>

            {/* Grade Distribution & Risk Explanation */}
            <div
                style={{
                    display: 'grid',
                    gridTemplateColumns: '2fr 1fr',
                    gap: '24px',
                    flexWrap: 'wrap',
                }}
            >
                {/* Grade Chart */}
                <div className={s.card}>
                    <h4
                        style={{
                            fontSize: '16px',
                            fontWeight: '600',
                            color: '#1e293b',
                            margin: '0 0 20px 0',
                        }}
                    >
                        Phân phối điểm số cuối kỳ của lớp
                    </h4>
                    {scoredStudentsCount === 0 ? (
                        <div
                            style={{
                                height: '200px',
                                display: 'flex',
                                alignItems: 'center',
                                justifyContent: 'center',
                                color: '#64748b',
                                fontSize: '14px',
                                fontStyle: 'italic',
                            }}
                        >
                            Chưa có học viên nào được nhập điểm cuối kỳ.
                        </div>
                    ) : (
                        <div
                            style={{
                                display: 'flex',
                                flexDirection: 'column',
                                gap: '16px',
                                marginTop: '16px',
                            }}
                        >
                            {/* Bar 1: Excellent */}
                            <div>
                                <div
                                    style={{
                                        display: 'flex',
                                        justifyContent: 'space-between',
                                        fontSize: '13px',
                                        marginBottom: '6px',
                                    }}
                                >
                                    <span
                                        style={{
                                            fontWeight: '500',
                                            color: '#1e293b',
                                        }}
                                    >
                                        🏆 Xuất sắc (≥ 8.5)
                                    </span>
                                    <span style={{ color: '#64748b' }}>
                                        {excellentCount} học viên (
                                        {getPercent(excellentCount)}%)
                                    </span>
                                </div>
                                <div
                                    style={{
                                        width: '100%',
                                        height: '8px',
                                        background: '#f1f5f9',
                                        borderRadius: '4px',
                                        overflow: 'hidden',
                                    }}
                                >
                                    <div
                                        style={{
                                            width: `${getPercent(excellentCount)}%`,
                                            height: '100%',
                                            background: '#10b981',
                                            borderRadius: '4px',
                                        }}
                                    ></div>
                                </div>
                            </div>

                            {/* Bar 2: Good */}
                            <div>
                                <div
                                    style={{
                                        display: 'flex',
                                        justifyContent: 'space-between',
                                        fontSize: '13px',
                                        marginBottom: '6px',
                                    }}
                                >
                                    <span
                                        style={{
                                            fontWeight: '500',
                                            color: '#1e293b',
                                        }}
                                    >
                                        📈 Khá (7.0 - 8.4)
                                    </span>
                                    <span style={{ color: '#64748b' }}>
                                        {goodCount} học viên (
                                        {getPercent(goodCount)}%)
                                    </span>
                                </div>
                                <div
                                    style={{
                                        width: '100%',
                                        height: '8px',
                                        background: '#f1f5f9',
                                        borderRadius: '4px',
                                        overflow: 'hidden',
                                    }}
                                >
                                    <div
                                        style={{
                                            width: `${getPercent(goodCount)}%`,
                                            height: '100%',
                                            background: '#3b82f6',
                                            borderRadius: '4px',
                                        }}
                                    ></div>
                                </div>
                            </div>

                            {/* Bar 3: Average */}
                            <div>
                                <div
                                    style={{
                                        display: 'flex',
                                        justifyContent: 'space-between',
                                        fontSize: '13px',
                                        marginBottom: '6px',
                                    }}
                                >
                                    <span
                                        style={{
                                            fontWeight: '500',
                                            color: '#1e293b',
                                        }}
                                    >
                                        ⚖️ Trung bình (5.0 - 6.9)
                                    </span>
                                    <span style={{ color: '#64748b' }}>
                                        {averageCount} học viên (
                                        {getPercent(averageCount)}%)
                                    </span>
                                </div>
                                <div
                                    style={{
                                        width: '100%',
                                        height: '8px',
                                        background: '#f1f5f9',
                                        borderRadius: '4px',
                                        overflow: 'hidden',
                                    }}
                                >
                                    <div
                                        style={{
                                            width: `${getPercent(averageCount)}%`,
                                            height: '100%',
                                            background: '#f59e0b',
                                            borderRadius: '4px',
                                        }}
                                    ></div>
                                </div>
                            </div>

                            {/* Bar 4: Weak */}
                            <div>
                                <div
                                    style={{
                                        display: 'flex',
                                        justifyContent: 'space-between',
                                        fontSize: '13px',
                                        marginBottom: '6px',
                                    }}
                                >
                                    <span
                                        style={{
                                            fontWeight: '500',
                                            color: '#1e293b',
                                        }}
                                    >
                                        ⚠️ Yếu (&lt; 5.0)
                                    </span>
                                    <span style={{ color: '#64748b' }}>
                                        {weakCount} học viên (
                                        {getPercent(weakCount)}%)
                                    </span>
                                </div>
                                <div
                                    style={{
                                        width: '100%',
                                        height: '8px',
                                        background: '#f1f5f9',
                                        borderRadius: '4px',
                                        overflow: 'hidden',
                                    }}
                                >
                                    <div
                                        style={{
                                            width: `${getPercent(weakCount)}%`,
                                            height: '100%',
                                            background: '#ef4444',
                                            borderRadius: '4px',
                                        }}
                                    ></div>
                                </div>
                            </div>
                        </div>
                    )}
                </div>

                {/* Risk Alert Side Panel */}
                <div
                    className={s.card}
                    style={{
                        background: '#fffefc',
                        border: '1px solid #fef3c7',
                        display: 'flex',
                        flexDirection: 'column',
                    }}
                >
                    <h4
                        style={{
                            fontSize: '16px',
                            fontWeight: '600',
                            color: '#b45309',
                            margin: '0 0 16px 0',
                            display: 'flex',
                            alignItems: 'center',
                            gap: '6px',
                        }}
                    >
                        ⚠️ Học viên có nguy cơ (At-Risk)
                    </h4>
                    {atRiskStudents.length === 0 ? (
                        <p
                            style={{
                                fontSize: '13px',
                                color: '#15803d',
                                fontStyle: 'italic',
                                margin: 0,
                            }}
                        >
                            Tuyệt vời! Không có học viên nào thuộc diện cảnh báo
                            học tập hoặc chuyên cần thấp.
                        </p>
                    ) : (
                        <div
                            style={{
                                display: 'flex',
                                flexDirection: 'column',
                                gap: '12px',
                                maxHeight: '220px',
                                overflowY: 'auto',
                            }}
                        >
                            {atRiskStudents.map((student) => (
                                <div
                                    key={student.student_id}
                                    style={{
                                        padding: '10px 12px',
                                        background: '#fff',
                                        border: '1px solid #fee2e2',
                                        borderRadius: '8px',
                                        fontSize: '13px',
                                    }}
                                >
                                    <div
                                        style={{
                                            fontWeight: '600',
                                            color: '#1e293b',
                                        }}
                                    >
                                        {student.student_name}
                                    </div>
                                    <div
                                        style={{
                                            display: 'flex',
                                            gap: '8px',
                                            marginTop: '4px',
                                            flexWrap: 'wrap',
                                        }}
                                    >
                                        {student.isLowAttendance && (
                                            <span
                                                style={{
                                                    padding: '2px 6px',
                                                    background: '#fee2e2',
                                                    color: '#991b1b',
                                                    borderRadius: '4px',
                                                    fontSize: '11px',
                                                    fontWeight: '500',
                                                }}
                                            >
                                                Chuyên cần thấp (
                                                {student.attendance_rate.toFixed(
                                                    1
                                                )}
                                                %)
                                            </span>
                                        )}
                                        {student.isLowGrade && (
                                            <span
                                                style={{
                                                    padding: '2px 6px',
                                                    background: '#ffedd5',
                                                    color: '#c2410c',
                                                    borderRadius: '4px',
                                                    fontSize: '11px',
                                                    fontWeight: '500',
                                                }}
                                            >
                                                Điểm thấp (
                                                {student.finalScore?.toFixed(1)}
                                                )
                                            </span>
                                        )}
                                    </div>
                                </div>
                            ))}
                        </div>
                    )}
                </div>
            </div>

            {/* Full Table Report */}
            <div className={s.card}>
                <div
                    style={{
                        display: 'flex',
                        justifyContent: 'space-between',
                        alignItems: 'center',
                        gap: 12,
                        flexWrap: 'wrap',
                        marginBottom: '16px',
                    }}
                >
                    <h4
                        style={{
                            fontSize: '16px',
                            fontWeight: '600',
                            color: '#1e293b',
                            margin: 0,
                        }}
                    >
                        Thống kê chi tiết toàn bộ học viên lớp học
                    </h4>
                    {classId && (
                        <ButtonPrimary
                            size="sm"
                            loading={isExportingCsv}
                            onClick={() => void handleExportClassCsv()}
                        >
                            Xuất báo cáo CSV
                        </ButtonPrimary>
                    )}
                </div>
                <div className={s.tableContainer}>
                    <table className={s.studentTable}>
                        <thead>
                            <tr>
                                <th>Học viên</th>
                                <th>Chuyên cần</th>
                                <th style={{ textAlign: 'center' }}>Đi học</th>
                                <th style={{ textAlign: 'center' }}>Muộn</th>
                                <th style={{ textAlign: 'center' }}>Vắng</th>
                                <th style={{ textAlign: 'center' }}>Có phép</th>
                                <th>Điểm số</th>
                                <th>Xếp loại</th>
                                <th>Trạng thái</th>
                            </tr>
                        </thead>
                        <tbody>
                            {studentReports.map((student) => (
                                <tr
                                    key={student.student_id}
                                    onClick={() =>
                                        setSelectedStudentId(student.student_id)
                                    }
                                    style={{ cursor: 'pointer' }}
                                    title="Nhấn để xem hồ sơ học lực chi tiết"
                                >
                                    <td className={s.studentNameCol}>
                                        {student.student_name}
                                    </td>
                                    <td>
                                        <span
                                            style={{
                                                fontWeight: 600,
                                                color:
                                                    student.attendance_rate >=
                                                    80
                                                        ? '#16a34a'
                                                        : '#dc2626',
                                            }}
                                        >
                                            {student.attendance_rate.toFixed(1)}
                                            %
                                        </span>
                                    </td>
                                    <td style={{ textAlign: 'center' }}>
                                        <span
                                            style={{
                                                display: 'inline-flex',
                                                alignItems: 'center',
                                                gap: '4px',
                                                padding: '3px 8px',
                                                borderRadius: '6px',
                                                fontSize: '12px',
                                                fontWeight: 600,
                                                background: '#dcfce7',
                                                color: '#166534',
                                            }}
                                        >
                                            {student.present}
                                        </span>
                                    </td>
                                    <td style={{ textAlign: 'center' }}>
                                        <span
                                            style={{
                                                display: 'inline-flex',
                                                alignItems: 'center',
                                                gap: '4px',
                                                padding: '3px 8px',
                                                borderRadius: '6px',
                                                fontSize: '12px',
                                                fontWeight: 600,
                                                background:
                                                    student.late > 0
                                                        ? '#fef9c3'
                                                        : '#f1f5f9',
                                                color:
                                                    student.late > 0
                                                        ? '#854d0e'
                                                        : '#94a3b8',
                                            }}
                                        >
                                            {student.late}
                                        </span>
                                    </td>
                                    <td style={{ textAlign: 'center' }}>
                                        <span
                                            style={{
                                                display: 'inline-flex',
                                                alignItems: 'center',
                                                gap: '4px',
                                                padding: '3px 8px',
                                                borderRadius: '6px',
                                                fontSize: '12px',
                                                fontWeight: 600,
                                                background:
                                                    student.absent > 0
                                                        ? '#fee2e2'
                                                        : '#f1f5f9',
                                                color:
                                                    student.absent > 0
                                                        ? '#991b1b'
                                                        : '#94a3b8',
                                            }}
                                        >
                                            {student.absent}
                                        </span>
                                    </td>
                                    <td style={{ textAlign: 'center' }}>
                                        <span
                                            style={{
                                                display: 'inline-flex',
                                                alignItems: 'center',
                                                gap: '4px',
                                                padding: '3px 8px',
                                                borderRadius: '6px',
                                                fontSize: '12px',
                                                fontWeight: 600,
                                                background:
                                                    student.excused > 0
                                                        ? '#dbeafe'
                                                        : '#f1f5f9',
                                                color:
                                                    student.excused > 0
                                                        ? '#1e40af'
                                                        : '#94a3b8',
                                            }}
                                        >
                                            {student.excused}
                                        </span>
                                    </td>
                                    <td style={{ fontWeight: 600 }}>
                                        {student.finalScore !== null ? (
                                            <span
                                                style={{
                                                    color:
                                                        student.finalScore >=
                                                        7.0
                                                            ? '#16a34a'
                                                            : '#c2410c',
                                                }}
                                            >
                                                {student.finalScore.toFixed(1)}{' '}
                                                / 10
                                            </span>
                                        ) : (
                                            <span
                                                style={{
                                                    color: '#94a3b8',
                                                    fontStyle: 'italic',
                                                    fontSize: '13px',
                                                }}
                                            >
                                                Chưa có
                                            </span>
                                        )}
                                    </td>
                                    <td>
                                        <span
                                            style={{
                                                padding: '4px 8px',
                                                borderRadius: '6px',
                                                fontSize: '12px',
                                                fontWeight: '500',
                                                backgroundColor:
                                                    student.academicStatus ===
                                                    'Xuất sắc'
                                                        ? '#d1fae5'
                                                        : student.academicStatus ===
                                                            'Khá'
                                                          ? '#dbeafe'
                                                          : student.academicStatus ===
                                                              'Trung bình'
                                                            ? '#fef3c7'
                                                            : student.academicStatus ===
                                                                'Yếu'
                                                              ? '#fee2e2'
                                                              : '#f1f5f9',
                                                color:
                                                    student.academicStatus ===
                                                    'Xuất sắc'
                                                        ? '#065f46'
                                                        : student.academicStatus ===
                                                            'Khá'
                                                          ? '#1e40af'
                                                          : student.academicStatus ===
                                                              'Trung bình'
                                                            ? '#92400e'
                                                            : student.academicStatus ===
                                                                'Yếu'
                                                              ? '#991b1b'
                                                              : '#475569',
                                            }}
                                        >
                                            {student.academicStatus}
                                        </span>
                                    </td>
                                    <td>
                                        {student.isAtRisk ? (
                                            <span
                                                style={{
                                                    color: '#dc2626',
                                                    fontWeight: '600',
                                                    fontSize: '13px',
                                                    display: 'flex',
                                                    alignItems: 'center',
                                                    gap: '4px',
                                                }}
                                            >
                                                Cảnh báo
                                            </span>
                                        ) : (
                                            <span
                                                style={{
                                                    color: '#16a34a',
                                                    fontWeight: '500',
                                                    fontSize: '13px',
                                                }}
                                            >
                                                Bình thường
                                            </span>
                                        )}
                                    </td>
                                </tr>
                            ))}
                        </tbody>
                    </table>
                </div>
            </div>

            {/* Skill & Mistake Insights (recharts) */}
            {insights && (
                <>
                    <div
                        style={{
                            display: 'grid',
                            gridTemplateColumns:
                                'repeat(auto-fit, minmax(320px, 1fr))',
                            gap: '24px',
                        }}
                    >
                        <div className={s.card}>
                            <h4
                                style={{
                                    fontSize: '16px',
                                    fontWeight: 600,
                                    color: 'var(--color-text-primary)',
                                    margin: '0 0 16px',
                                }}
                            >
                                Điểm trung bình 4 kỹ năng IELTS
                            </h4>
                            <div style={{ width: '100%', height: 220 }}>
                                <ResponsiveContainer width="100%" height="100%">
                                    <BarChart data={skillChartData}>
                                        <CartesianGrid strokeDasharray="3 3" />
                                        <XAxis dataKey="skill" />
                                        <YAxis domain={[0, 9]} />
                                        <Tooltip />
                                        <Bar
                                            dataKey="score"
                                            name="Band TB"
                                            fill="#175676"
                                            radius={[6, 6, 0, 0]}
                                        />
                                    </BarChart>
                                </ResponsiveContainer>
                            </div>
                        </div>

                        <div className={s.card}>
                            <h4
                                style={{
                                    fontSize: '16px',
                                    fontWeight: 600,
                                    color: 'var(--color-text-primary)',
                                    margin: '0 0 16px',
                                }}
                            >
                                Lỗi sai học viên theo kỹ năng
                            </h4>
                            {mistakesChartData.length === 0 ? (
                                <p
                                    style={{
                                        fontSize: 13,
                                        color: 'var(--color-text-secondary)',
                                    }}
                                >
                                    Chưa ghi nhận lỗi sai nào từ sổ tay lỗi sai
                                    của học viên trong lớp.
                                </p>
                            ) : (
                                <div style={{ width: '100%', height: 220 }}>
                                    <ResponsiveContainer
                                        width="100%"
                                        height="100%"
                                    >
                                        <BarChart data={mistakesChartData}>
                                            <CartesianGrid strokeDasharray="3 3" />
                                            <XAxis dataKey="skill" />
                                            <YAxis allowDecimals={false} />
                                            <Tooltip />
                                            <Bar
                                                dataKey="unresolved"
                                                name="Chưa khắc phục"
                                                fill="#d62839"
                                                radius={[6, 6, 0, 0]}
                                            />
                                            <Bar
                                                dataKey="total"
                                                name="Tổng lỗi"
                                                fill="#4ba3c3"
                                                radius={[6, 6, 0, 0]}
                                            />
                                        </BarChart>
                                    </ResponsiveContainer>
                                </div>
                            )}
                        </div>
                    </div>

                    <div
                        style={{
                            display: 'grid',
                            gridTemplateColumns:
                                'repeat(auto-fit, minmax(320px, 1fr))',
                            gap: '24px',
                        }}
                    >
                        <div className={s.card}>
                            <h4
                                style={{
                                    fontSize: '16px',
                                    fontWeight: 600,
                                    color: 'var(--color-text-primary)',
                                    margin: '0 0 12px',
                                }}
                            >
                                Top câu hỏi học viên sai nhiều nhất
                            </h4>
                            {insights.top_mistakes.length === 0 ? (
                                <p
                                    style={{
                                        fontSize: 13,
                                        color: 'var(--color-text-secondary)',
                                    }}
                                >
                                    Chưa có dữ liệu lỗi sai lặp lại.
                                </p>
                            ) : (
                                <div
                                    style={{
                                        display: 'flex',
                                        flexDirection: 'column',
                                        gap: 10,
                                    }}
                                >
                                    {insights.top_mistakes.map((item, idx) => (
                                        <div
                                            key={`${item.skill}-${idx}`}
                                            style={{
                                                padding: '10px 12px',
                                                borderRadius: 10,
                                                border: '1px solid var(--color-border-default)',
                                                fontSize: 13,
                                            }}
                                        >
                                            <div
                                                style={{
                                                    display: 'flex',
                                                    justifyContent:
                                                        'space-between',
                                                    gap: 8,
                                                    marginBottom: 4,
                                                    fontSize: 11,
                                                    fontWeight: 600,
                                                    color: '#175676',
                                                }}
                                            >
                                                <span>
                                                    {SKILL_LABELS[item.skill] ??
                                                        item.skill}
                                                </span>
                                                <span
                                                    style={{ color: '#d62839' }}
                                                >
                                                    {item.affected_students} HV
                                                    sai ({item.occurrences} lần)
                                                </span>
                                            </div>
                                            <div>{item.question_text}</div>
                                        </div>
                                    ))}
                                </div>
                            )}
                        </div>

                        <div className={s.card}>
                            <h4
                                style={{
                                    fontSize: '16px',
                                    fontWeight: 600,
                                    color: 'var(--color-text-primary)',
                                    margin: '0 0 12px',
                                }}
                            >
                                Phát âm IPA của lớp
                                {insights.pronunciation_summary
                                    .average_score !== null
                                    ? ` (TB: ${insights.pronunciation_summary.average_score})`
                                    : ''}
                            </h4>
                            {insights.pronunciation_summary.weak_phonemes
                                .length === 0 ? (
                                <p
                                    style={{
                                        fontSize: 13,
                                        color: 'var(--color-text-secondary)',
                                    }}
                                >
                                    Chưa có dữ liệu luyện phát âm của lớp.
                                </p>
                            ) : (
                                <div
                                    style={{
                                        display: 'flex',
                                        flexWrap: 'wrap',
                                        gap: 10,
                                    }}
                                >
                                    {insights.pronunciation_summary.weak_phonemes.map(
                                        (ph) => (
                                            <div
                                                key={ph.phoneme}
                                                style={{
                                                    padding: '10px 12px',
                                                    borderRadius: 10,
                                                    border: '1px solid var(--color-border-default)',
                                                    minWidth: 110,
                                                }}
                                            >
                                                <div
                                                    style={{
                                                        fontWeight: 700,
                                                        fontSize: 15,
                                                        color: '#d62839',
                                                    }}
                                                >
                                                    /{ph.phoneme}/
                                                </div>
                                                <div
                                                    style={{
                                                        fontSize: 12,
                                                        color: 'var(--color-text-secondary)',
                                                    }}
                                                >
                                                    TB:{' '}
                                                    {ph.avg_score !== null
                                                        ? ph.avg_score
                                                        : '—'}{' '}
                                                    · {ph.affected_students} HV
                                                </div>
                                            </div>
                                        )
                                    )}
                                </div>
                            )}
                        </div>
                    </div>
                </>
            )}

            {/* 360° Student Academic Modal */}
            {selectedStudentSnapshot && (
                <div
                    onClick={() => setSelectedStudentId(null)}
                    style={{
                        position: 'fixed',
                        inset: 0,
                        background: 'rgba(15, 23, 42, 0.55)',
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        zIndex: 1200,
                        padding: 16,
                    }}
                >
                    <div
                        onClick={(e) => e.stopPropagation()}
                        style={{
                            width: '100%',
                            maxWidth: 520,
                            borderRadius: 18,
                            background: '#fff',
                            padding: 24,
                            display: 'flex',
                            flexDirection: 'column',
                            gap: 16,
                        }}
                    >
                        <div
                            style={{
                                display: 'flex',
                                justifyContent: 'space-between',
                                alignItems: 'center',
                            }}
                        >
                            <h3 style={{ margin: 0, fontSize: 18 }}>
                                Hồ sơ học lực:{' '}
                                {selectedStudentSnapshot.student_name}
                            </h3>
                            <button
                                type="button"
                                onClick={() => setSelectedStudentId(null)}
                                style={{
                                    border: 'none',
                                    background: 'transparent',
                                    cursor: 'pointer',
                                    fontSize: 14,
                                    fontWeight: 600,
                                    color: '#64748b',
                                }}
                            >
                                Đóng
                            </button>
                        </div>

                        <div
                            style={{
                                display: 'grid',
                                gridTemplateColumns: 'repeat(2, 1fr)',
                                gap: 10,
                            }}
                        >
                            {[
                                'reading',
                                'listening',
                                'writing',
                                'speaking',
                            ].map((sk) => (
                                <div
                                    key={sk}
                                    style={{
                                        padding: 12,
                                        borderRadius: 10,
                                        border: '1px solid #e2e8f0',
                                    }}
                                >
                                    <div
                                        style={{
                                            fontSize: 12,
                                            color: '#64748b',
                                        }}
                                    >
                                        {SKILL_LABELS[sk]}
                                    </div>
                                    <div
                                        style={{
                                            fontSize: 20,
                                            fontWeight: 700,
                                            color: '#175676',
                                        }}
                                    >
                                        {selectedStudentSnapshot.skill_scores[
                                            sk
                                        ] !== null &&
                                        selectedStudentSnapshot.skill_scores[
                                            sk
                                        ] !== undefined
                                            ? selectedStudentSnapshot
                                                  .skill_scores[sk]
                                            : '—'}
                                    </div>
                                </div>
                            ))}
                        </div>

                        <div
                            style={{
                                display: 'grid',
                                gridTemplateColumns: 'repeat(3, 1fr)',
                                gap: 10,
                                fontSize: 13,
                            }}
                        >
                            <div
                                style={{
                                    padding: 10,
                                    borderRadius: 10,
                                    background: '#f8fafc',
                                }}
                            >
                                <div style={{ color: '#64748b', fontSize: 11 }}>
                                    Bài thi đã nộp
                                </div>
                                <div style={{ fontWeight: 700 }}>
                                    {selectedStudentSnapshot.tests_completed}
                                </div>
                            </div>
                            <div
                                style={{
                                    padding: 10,
                                    borderRadius: 10,
                                    background: '#f8fafc',
                                }}
                            >
                                <div style={{ color: '#64748b', fontSize: 11 }}>
                                    Lỗi chưa khắc phục
                                </div>
                                <div
                                    style={{
                                        fontWeight: 700,
                                        color: '#d62839',
                                    }}
                                >
                                    {
                                        selectedStudentSnapshot.unresolved_mistakes
                                    }
                                    /{selectedStudentSnapshot.total_mistakes}
                                </div>
                            </div>
                            <div
                                style={{
                                    padding: 10,
                                    borderRadius: 10,
                                    background: '#f8fafc',
                                }}
                            >
                                <div style={{ color: '#64748b', fontSize: 11 }}>
                                    Phát âm TB
                                </div>
                                <div style={{ fontWeight: 700 }}>
                                    {selectedStudentSnapshot.avg_pronunciation_score !==
                                    null
                                        ? selectedStudentSnapshot.avg_pronunciation_score
                                        : '—'}
                                </div>
                            </div>
                        </div>
                    </div>
                </div>
            )}
        </div>
    )
}

export default ClassReportsTab
