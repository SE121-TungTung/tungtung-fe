import React, { useEffect, useState } from 'react'
import { useLocation, useNavigate } from 'react-router-dom'
import {
    dismissEntryPrompt,
    fetchActiveStudentExamSessions,
    isEntryPromptDismissed,
    resumeExamSession,
    type ActiveExamSession,
} from '@/lib/activeExamSession'
import { useSession } from '@/stores/session.store'
import { ExamSessionModal } from './ExamSessionModal'
import s from './ExamSessionModal.module.css'

function isInsideExamRoom(pathname: string): boolean {
    if (pathname.includes('/take/')) return true
    if (/^\/student\/adaptive-quiz\/[^/]+$/.test(pathname)) return true
    return false
}

export const ActiveExamEntryPrompt: React.FC = () => {
    const user = useSession((st) => st.user)
    const location = useLocation()
    const navigate = useNavigate()

    const [activeSession, setActiveSession] =
        useState<ActiveExamSession | null>(null)
    const [isOpen, setIsOpen] = useState(false)

    const isStudentOrGuest =
        user?.role === 'student' || user?.role === 'guest_student'
    const inExamRoom = isInsideExamRoom(location.pathname)

    useEffect(() => {
        if (!isStudentOrGuest || !user?.id || inExamRoom) {
            return
        }

        let cancelled = false
        ;(async () => {
            try {
                const sessions = await fetchActiveStudentExamSessions()
                if (cancelled || sessions.length === 0) return

                const candidate = sessions.find(
                    (sess) => !isEntryPromptDismissed(sess.id)
                )
                if (!candidate) return

                setActiveSession(candidate)
                setIsOpen(true)
            } catch {
                // Non-blocking entry check
            }
        })()

        return () => {
            cancelled = true
        }
    }, [isStudentOrGuest, user?.id, inExamRoom])

    if (!activeSession || inExamRoom) {
        return null
    }

    const handleLater = () => {
        dismissEntryPrompt(activeSession.id)
        setIsOpen(false)
    }

    const handleResume = () => {
        setIsOpen(false)
        resumeExamSession(activeSession, navigate)
    }

    return (
        <ExamSessionModal
            isOpen={isOpen}
            tone="brand"
            badgeText="Phiên làm bài chưa hoàn thành"
            title="Bạn đang có bài kiểm tra làm dở"
            subtitle="Bạn có muốn quay lại làm tiếp bài kiểm tra trước đó không?"
            primaryLabel="Tiếp tục làm bài"
            onPrimary={handleResume}
            secondaryLabel="Để sau"
            onSecondary={handleLater}
            onDismiss={handleLater}
        >
            <div
                style={{
                    padding: '12px 14px',
                    borderRadius: '14px',
                    background: 'var(--glass-subcard-bg)',
                    border: '1px solid var(--glass-panel-border)',
                    display: 'flex',
                    flexDirection: 'column',
                    gap: '4px',
                }}
            >
                <strong
                    style={{
                        color: 'var(--color-text-primary)',
                        fontSize: '0.95rem',
                    }}
                >
                    {activeSession.title}
                </strong>
                <span className={s.subtitle}>
                    Trạng thái: {activeSession.progressLabel}
                </span>
            </div>
        </ExamSessionModal>
    )
}

export default ActiveExamEntryPrompt
