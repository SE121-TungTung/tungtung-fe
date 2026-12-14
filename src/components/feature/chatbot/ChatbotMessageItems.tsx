import { useState } from 'react'
import ReactMarkdown from 'react-markdown'
import remarkGfm from 'remark-gfm'
import {
    formatCitationSnippet,
    normalizeChatbotMarkdown,
    type AgentToolCallEvent,
    type AgentUiActionEvent,
    type ChatbotSourceCitation,
} from '@/lib/chatbot'
import type { PortalChatMessage } from '@/hooks/useChatbotSession'
import BookOpenIcon from '@/assets/Book Open.svg'
import s from './Chatbot.module.css'

export const CitationBadgeGroup = ({
    sources,
}: {
    sources: ChatbotSourceCitation[]
}) => {
    const [expanded, setExpanded] = useState(false)
    const [selectedIdx, setSelectedIdx] = useState<number | null>(null)

    if (!sources || sources.length === 0) return null

    return (
        <div className={s.citationWrapper}>
            <button
                type="button"
                className={`${s.citationBadgeBtn} ${expanded ? s.citationBadgeActive : ''}`}
                onClick={() => {
                    setExpanded((prev) => !prev)
                    if (!expanded && selectedIdx === null) {
                        setSelectedIdx(0)
                    }
                }}
            >
                <img
                    src={BookOpenIcon}
                    alt=""
                    className={s.citationIcon}
                    aria-hidden="true"
                />
                <span>Nguồn trích dẫn ({sources.length})</span>
            </button>

            {expanded && (
                <div className={s.citationPanel}>
                    <div className={s.citationTabs}>
                        {sources.map((src, idx) => (
                            <button
                                key={`${src.doc_id}-${idx}`}
                                type="button"
                                className={`${s.citationTab} ${selectedIdx === idx ? s.citationTabActive : ''}`}
                                onClick={() => setSelectedIdx(idx)}
                            >
                                [{idx + 1}] {src.title}
                            </button>
                        ))}
                    </div>
                    {selectedIdx !== null && sources[selectedIdx] && (
                        <div className={s.citationDetail}>
                            <div className={s.citationDetailHeader}>
                                <span className={s.citationDocTitle}>
                                    {sources[selectedIdx].title}
                                </span>
                                <span className={s.citationCategoryTag}>
                                    {sources[selectedIdx].doc_category ===
                                    'learning'
                                        ? 'Học thuật IELTS'
                                        : 'Quy chế & Học vụ'}
                                </span>
                            </div>
                            <p className={s.citationSnippet}>
                                &ldquo;
                                {formatCitationSnippet(
                                    sources[selectedIdx].snippet
                                )}
                                &rdquo;
                            </p>
                            <div className={s.citationMeta}>
                                <span>
                                    Tệp: {sources[selectedIdx].filename}
                                </span>
                            </div>
                        </div>
                    )}
                </div>
            )}
        </div>
    )
}

export const AgentToolStatusList = ({
    toolCalls,
}: {
    toolCalls?: AgentToolCallEvent[]
}) => {
    if (!toolCalls || toolCalls.length === 0) return null

    return (
        <div className={s.toolStatusList}>
            {toolCalls.map((tc, idx) => {
                const isRunning = tc.status === 'running'
                return (
                    <div
                        key={`${tc.tool}-${idx}`}
                        className={`${s.toolStatusPill} ${isRunning ? s.toolStatusRunning : s.toolStatusDone}`}
                    >
                        <span
                            className={
                                isRunning ? s.toolSpinnerDot : s.toolCheckDot
                            }
                            aria-hidden="true"
                        />
                        <span>{tc.label}</span>
                    </div>
                )
            })}
        </div>
    )
}

export const AgentNavigationBadges = ({
    uiActions,
    onNavigate,
}: {
    uiActions?: AgentUiActionEvent[]
    onNavigate: (route: string) => void
}) => {
    if (!uiActions || uiActions.length === 0) return null

    return (
        <div className={s.uiActionList}>
            {uiActions.map((act, idx) => (
                <button
                    key={`${act.route_key}-${idx}`}
                    type="button"
                    className={s.uiActionBtn}
                    onClick={() => onNavigate(act.route)}
                >
                    <span>Đã chuyển đến: {act.label}</span>
                    <span className={s.uiActionRouteTag}>{act.route}</span>
                </button>
            ))}
        </div>
    )
}

export const ChatbotBotMessageContent = ({
    msg,
    isStreamingHere,
    onNavigate,
}: {
    msg: PortalChatMessage
    isStreamingHere: boolean
    onNavigate: (route: string) => void
}) => (
    <>
        {msg.toolCalls && msg.toolCalls.length > 0 && (
            <AgentToolStatusList toolCalls={msg.toolCalls} />
        )}
        {msg.fallbackNotice && (
            <div className={s.fallbackBanner}>{msg.fallbackNotice}</div>
        )}
        <div className={s.markdownContent}>
            {msg.text ? (
                <ReactMarkdown remarkPlugins={[remarkGfm]}>
                    {normalizeChatbotMarkdown(msg.text)}
                </ReactMarkdown>
            ) : isStreamingHere ? (
                <div className={s.typingIndicator}>
                    <span className={s.typingDot} />
                    <span className={s.typingDot} />
                    <span className={s.typingDot} />
                </div>
            ) : null}
        </div>
        {msg.stoppedByUser && (
            <div className={s.stoppedNote}>Đã dừng giữa chừng</div>
        )}
        {msg.uiActions && msg.uiActions.length > 0 && (
            <AgentNavigationBadges
                uiActions={msg.uiActions}
                onNavigate={onNavigate}
            />
        )}
        {msg.sources && msg.sources.length > 0 && (
            <CitationBadgeGroup sources={msg.sources} />
        )}
    </>
)
