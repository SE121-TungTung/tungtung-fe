import React, { useState, useEffect } from 'react'
import { useNavigate } from 'react-router-dom'
import s from './ProfileOverview.module.css'
import { ProfileHeaderCard } from './ProfileHeaderCard'
import QuotaUsageCard from './QuotaUsageCard'
import type { Role, User } from '@/types/auth'
import Card from '@/components/common/card/Card'
import ButtonGlow from '@/components/common/button/ButtonGlow'
import { TestHistoryItem, type TestAttempt } from './TestHistoryItem'
import StatCard from '@/components/common/card/StatCard'
import { testApi } from '@/lib/test'
import { useUIStore } from '@/stores/ui.store'
import type { TestAttemptHistoryResponse } from '@/types/test.types'

interface LearnerStatsProps {
    user: User
    onEditClick?: () => void
}

const LearnerStats: React.FC<LearnerStatsProps> = ({ user, onEditClick }) => {
    const navigate = useNavigate()
    const theme = useUIStore((st) => st.theme)
    const uiMode: 'light' | 'dark' = theme === 'dark' ? 'dark' : 'light'

    const [attempts, setAttempts] = useState<TestAttemptHistoryResponse[]>([])
    const [loadingAttempts, setLoadingAttempts] = useState(true)

    useEffect(() => {
        let isMounted = true
        setLoadingAttempts(true)
        testApi
            .listMyAttemptsHistory()
            .then((data) => {
                if (isMounted) {
                    setAttempts(data)
                }
            })
            .catch((err) => {
                console.error('Failed to load attempt history:', err)
            })
            .finally(() => {
                if (isMounted) {
                    setLoadingAttempts(false)
                }
            })
        return () => {
            isMounted = false
        }
    }, [])

    const targetBand = user?.preferences?.target_band
        ? parseFloat(user.preferences.target_band)
        : null

    const expectedExamDate = user?.preferences?.expected_exam_date
        ? (() => {
              try {
                  return new Date(
                      user.preferences.expected_exam_date
                  ).toLocaleDateString('vi-VN', {
                      day: '2-digit',
                      month: '2-digit',
                      year: 'numeric',
                  })
              } catch {
                  return user.preferences.expected_exam_date
              }
          })()
        : null

    const mappedAttempts: TestAttempt[] = attempts.map((att) => ({
        id: att.id,
        test_title: att.test_title,
        completed_at: att.submitted_at || att.started_at,
        scores: {
            listening: 0,
            reading: 0,
            writing: 0,
            speaking: 0,
            overall: att.score || 0,
        },
    }))

    return (
        <>
            <Card
                title="Mục tiêu & Hoạt động"
                variant="glass"
                mode={uiMode}
                controls={
                    onEditClick && !targetBand ? (
                        <ButtonGlow
                            size="sm"
                            variant="glass"
                            mode={uiMode}
                            glow={false}
                            onClick={onEditClick}
                        >
                            Đặt mục tiêu
                        </ButtonGlow>
                    ) : undefined
                }
            >
                <div className={s.statsGrid}>
                    <StatCard
                        variant="inset"
                        size="sm"
                        title="Band mục tiêu"
                        value={targetBand ? targetBand.toFixed(1) : '--'}
                        subtitle={targetBand ? 'IELTS' : 'Chưa thiết lập'}
                    />
                    <StatCard
                        variant="inset"
                        size="sm"
                        title="Dự kiến thi"
                        value={expectedExamDate || '--'}
                        subtitle={
                            expectedExamDate
                                ? 'Lịch thi mục tiêu'
                                : 'Chưa thiết lập'
                        }
                    />
                    <StatCard
                        variant="inset"
                        size="sm"
                        title="Bài thi đã làm"
                        value={loadingAttempts ? '--' : mappedAttempts.length}
                        subtitle={
                            mappedAttempts.length > 0
                                ? 'Lượt làm đã lưu'
                                : 'Chưa có lượt làm'
                        }
                    />
                </div>
            </Card>

            <Card title="Lịch sử thi" variant="glass" mode={uiMode}>
                <ul className={s.historyList}>
                    {loadingAttempts ? (
                        <li className={s.placeholder}>
                            Đang tải lịch sử thi...
                        </li>
                    ) : mappedAttempts.length > 0 ? (
                        mappedAttempts.map((attempt) => (
                            <TestHistoryItem
                                key={attempt.id}
                                attempt={attempt}
                                onViewDetails={(id) =>
                                    navigate(`/student/tests/results/${id}`)
                                }
                            />
                        ))
                    ) : (
                        <li className={s.placeholder}>Chưa có lịch sử thi.</li>
                    )}
                </ul>
            </Card>
        </>
    )
}

interface ProfileOverviewProps {
    user: User | null | undefined
    role: Role
    onEditClick?: () => void
}

export const ProfileOverview: React.FC<ProfileOverviewProps> = ({
    user,
    role,
    onEditClick,
}) => {
    const theme = useUIStore((st) => st.theme)
    const uiMode: 'light' | 'dark' = theme === 'dark' ? 'dark' : 'light'

    const renderRoleSpecificCards = () => {
        if (!user) return null
        switch (role) {
            case 'student':
            case 'guest_student':
                return <LearnerStats user={user} onEditClick={onEditClick} />
            case 'teacher':
            case 'ta':
                return (
                    <Card
                        title="Hiệu suất giảng dạy"
                        variant="glass"
                        mode={uiMode}
                    >
                        <div className={s.placeholder}>
                            KPI, lịch sử đánh giá và lớp đã dạy được quản lý tại
                            bảng điều khiển giảng viên.
                        </div>
                    </Card>
                )
            case 'office_admin':
            case 'center_admin':
            case 'system_admin':
                return (
                    <Card title="Quyền quản trị" variant="glass" mode={uiMode}>
                        <div className={s.placeholder}>
                            Tài khoản có quyền truy cập hệ thống quản trị trung
                            tâm.
                        </div>
                    </Card>
                )
            default:
                return null
        }
    }

    return (
        <>
            {user && (
                <ProfileHeaderCard user={user} onEditClick={onEditClick} />
            )}
            {user && <QuotaUsageCard />}
            {renderRoleSpecificCards()}
        </>
    )
}
