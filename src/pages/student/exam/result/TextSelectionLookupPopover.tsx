import React, { useCallback, useEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { useQueryClient } from '@tanstack/react-query'
import { Link } from 'react-router-dom'
import {
    lookupDictionary,
    type DictionaryLookupResponse,
} from '@/lib/api/dictionary.api'
import { createCard, createDeck, getDeckList } from '@/lib/flashcard'
import {
    addToPronunciationWordList,
    buildPracticeLink,
} from '@/lib/pronunciation'
import { useSession } from '@/stores/session.store'
import type { FlashcardDeck } from '@/types/flashcard'
import s from '../TestResultPage.module.css'
import {
    BookmarkPlusIcon,
    CheckCircleIcon,
    ExternalLinkIcon,
    Volume2Icon,
    XIcon,
} from './ResultIcons'
import {
    inferPronunciationTargetType,
    normalizeBackendWordType,
} from './resultHelpers'

interface TextSelectionLookupPopoverProps {
    children: React.ReactNode
    className?: string
    ariaLabel?: string
    /** CSS selector giới hạn vùng văn bản được phép kích hoạt tooltip tra từ (VD: '[data-lookup-scope="true"]'). */
    scopeSelector?: string
}

interface PopoverCoords {
    top: number
    left: number
    placement: 'above' | 'below'
    hidden: boolean
}

interface HttpStatusError extends Error {
    status?: number
}

const MAX_WORDS_ALLOWED = 15
const DEFAULT_DECK_TITLE = 'Từ vựng Luyện đề IELTS'
const MAX_CLIENT_CACHE = 120
const clientLookupCache = new Map<string, DictionaryLookupResponse>()

function getClientCache(
    word: string,
    context: string
): DictionaryLookupResponse | undefined {
    const cleanWord = word.trim().toLowerCase()
    const ctxKey = context.trim().slice(0, 80).toLowerCase()
    const exact = clientLookupCache.get(`${cleanWord}::${ctxKey}`)
    if (exact) return exact
    if (!cleanWord.includes(' ')) {
        return clientLookupCache.get(`word::${cleanWord}`)
    }
    return undefined
}

function setClientCache(
    word: string,
    context: string,
    value: DictionaryLookupResponse
) {
    if (clientLookupCache.size >= MAX_CLIENT_CACHE) {
        const oldest = clientLookupCache.keys().next().value
        if (oldest !== undefined) {
            clientLookupCache.delete(oldest)
        }
    }
    const cleanWord = word.trim().toLowerCase()
    const ctxKey = context.trim().slice(0, 80).toLowerCase()
    clientLookupCache.set(`${cleanWord}::${ctxKey}`, value)
    if (!cleanWord.includes(' ')) {
        clientLookupCache.set(`word::${cleanWord}`, value)
    }
}

function findNearestScrollContainer(
    node: Node | null,
    boundary: HTMLElement | null
): HTMLElement | null {
    let cur: HTMLElement | null =
        node instanceof HTMLElement ? node : (node?.parentElement ?? null)
    while (cur && cur !== document.body && cur !== document.documentElement) {
        const style = window.getComputedStyle(cur)
        const overflowY = style.overflowY
        if (
            (overflowY === 'auto' ||
                overflowY === 'scroll' ||
                overflowY === 'overlay') &&
            cur.scrollHeight > cur.clientHeight + 2
        ) {
            return cur
        }
        if (boundary && cur === boundary) break
        cur = cur.parentElement
    }
    return null
}

function extractSentenceContext(range: Range): string {
    const containerText = range.commonAncestorContainer.textContent ?? ''
    const cleaned = containerText.replace(/\s+/g, ' ').trim()
    if (!cleaned) return ''
    if (cleaned.length <= 280) return cleaned
    const selected = range.toString().replace(/\s+/g, ' ').trim()
    const idx = cleaned.toLowerCase().indexOf(selected.toLowerCase())
    if (idx < 0) return cleaned.slice(0, 280)
    const start = Math.max(0, idx - 110)
    const end = Math.min(cleaned.length, idx + selected.length + 140)
    return cleaned.slice(start, end).trim()
}

function clampPopoverPosition(
    rect: DOMRect,
    measuredHeight?: number,
    clipRect?: DOMRect | null
): PopoverCoords {
    const margin = 12
    const popWidth = Math.min(
        390,
        Math.max(260, window.innerWidth - margin * 2)
    )
    const estimatedHeight =
        measuredHeight && measuredHeight > 40 ? measuredHeight : 260

    const outsideViewport =
        rect.bottom < 8 ||
        rect.top > window.innerHeight - 8 ||
        rect.right < 4 ||
        rect.left > window.innerWidth - 4

    const outsideContainer = Boolean(
        clipRect &&
        (rect.bottom < clipRect.top + 4 ||
            rect.top > clipRect.bottom - 4 ||
            rect.right < clipRect.left + 4 ||
            rect.left > clipRect.right - 4)
    )

    const idealCenterX = rect.left + rect.width / 2
    const rawLeft = idealCenterX - popWidth / 2
    const left = Math.min(
        Math.max(margin, rawLeft),
        window.innerWidth - popWidth - margin
    )

    const canPlaceAbove = rect.top >= estimatedHeight + 20
    if (canPlaceAbove) {
        const top = Math.max(margin, rect.top - 10)
        return {
            top,
            left,
            placement: 'above',
            hidden: outsideViewport || outsideContainer,
        }
    }

    const belowTop = Math.min(
        rect.bottom + 10,
        Math.max(margin, window.innerHeight - estimatedHeight - margin)
    )
    return {
        top: belowTop,
        left,
        placement: 'below',
        hidden: outsideViewport || outsideContainer,
    }
}

export const TextSelectionLookupPopover: React.FC<
    TextSelectionLookupPopoverProps
> = ({ children, className, ariaLabel, scopeSelector }) => {
    const { user } = useSession()
    const queryClient = useQueryClient()

    const containerRef = useRef<HTMLElement | null>(null)
    const selectionRangeRef = useRef<Range | null>(null)
    const scrollContainerRef = useRef<HTMLElement | null>(null)
    const popoverElRef = useRef<HTMLDivElement | null>(null)
    const rafIdRef = useRef<number | null>(null)
    const selectionTimerRef = useRef<number | null>(null)
    const lookupRequestIdRef = useRef(0)
    const audioRef = useRef<HTMLAudioElement | null>(null)

    const [selectedText, setSelectedText] = useState<string>('')
    const [contextSentence, setContextSentence] = useState<string>('')
    const [coords, setCoords] = useState<PopoverCoords | null>(null)

    const [lookupLoading, setLookupLoading] = useState(false)
    const [lookupData, setLookupData] =
        useState<DictionaryLookupResponse | null>(null)
    const [lookupError, setLookupError] = useState<string | null>(null)

    const [isSpeaking, setIsSpeaking] = useState<'US' | 'UK' | null>(null)

    // Flashcard states
    const [showDeckPicker, setShowDeckPicker] = useState(false)
    const [decksLoading, setDecksLoading] = useState(false)
    const [ownedDecks, setOwnedDecks] = useState<FlashcardDeck[]>([])
    const [selectedDeckId, setSelectedDeckId] = useState<string>('')
    const [savingFlashcard, setSavingFlashcard] = useState(false)
    const [flashcardStatus, setFlashcardStatus] = useState<
        'idle' | 'saved' | 'duplicate' | 'error'
    >('idle')
    const [flashcardMsg, setFlashcardMsg] = useState<string | null>(null)

    // Pronunciation word list states
    const [savingPron, setSavingPron] = useState(false)
    const [pronSaved, setPronSaved] = useState(false)
    const [pronError, setPronError] = useState<string | null>(null)

    const syncPositionFromRange = useCallback(() => {
        const range = selectionRangeRef.current
        if (!range) return
        const rect = range.getBoundingClientRect()
        if (rect.width === 0 && rect.height === 0) return
        const measuredHeight =
            popoverElRef.current?.getBoundingClientRect().height
        const clipRect =
            scrollContainerRef.current?.getBoundingClientRect() ?? null
        setCoords(clampPopoverPosition(rect, measuredHeight, clipRect))
    }, [])

    const closePopover = useCallback(() => {
        selectionRangeRef.current = null
        scrollContainerRef.current = null
        if (rafIdRef.current !== null) {
            window.cancelAnimationFrame(rafIdRef.current)
            rafIdRef.current = null
        }
        setSelectedText('')
        setCoords(null)
        setLookupData(null)
        setLookupError(null)
        setShowDeckPicker(false)
        setFlashcardStatus('idle')
        setFlashcardMsg(null)
        setPronSaved(false)
        setPronError(null)
        setIsSpeaking(null)
        if (audioRef.current) {
            audioRef.current.pause()
            audioRef.current = null
        }
        if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
            window.speechSynthesis.cancel()
        }
    }, [])

    const handleSelectionEnd = useCallback(
        (eventTarget: EventTarget | null) => {
            if (
                eventTarget instanceof Element &&
                eventTarget.closest('[data-selection-popover="true"]')
            ) {
                return
            }

            if (selectionTimerRef.current !== null) {
                window.clearTimeout(selectionTimerRef.current)
            }

            selectionTimerRef.current = window.setTimeout(async () => {
                const sel = window.getSelection()
                if (!sel || sel.isCollapsed || sel.rangeCount === 0) {
                    return
                }

                const container = containerRef.current
                if (!container) return

                const anchorNode = sel.anchorNode
                const focusNode = sel.focusNode
                if (
                    !anchorNode ||
                    !focusNode ||
                    !container.contains(anchorNode) ||
                    !container.contains(focusNode)
                ) {
                    return
                }

                const anchorEl =
                    anchorNode instanceof Element
                        ? anchorNode
                        : anchorNode.parentElement
                const focusEl =
                    focusNode instanceof Element
                        ? focusNode
                        : focusNode.parentElement
                if (
                    anchorEl?.closest(
                        'button, a, input, textarea, select, [data-selection-popover="true"]'
                    )
                ) {
                    return
                }

                if (scopeSelector) {
                    const anchorScope = anchorEl?.closest(scopeSelector) ?? null
                    const focusScope = focusEl?.closest(scopeSelector) ?? null
                    if (
                        !anchorScope ||
                        !focusScope ||
                        anchorScope !== focusScope
                    ) {
                        return
                    }
                }

                const cleanText = sel
                    .toString()
                    .replace(/\s+/g, ' ')
                    .trim()
                    .replace(/^[^a-zA-Z0-9']+|[^a-zA-Z0-9']+$/g, '')

                if (cleanText.length < 2 || cleanText.length > 120) return
                if (!/[a-zA-Z]{2,}/.test(cleanText)) return

                const words = cleanText.split(' ').filter(Boolean)
                if (words.length > MAX_WORDS_ALLOWED) return

                const range = sel.getRangeAt(0).cloneRange()
                const rect = range.getBoundingClientRect()
                if (rect.width === 0 && rect.height === 0) return

                const scrollContainer = findNearestScrollContainer(
                    range.commonAncestorContainer,
                    container
                )
                selectionRangeRef.current = range
                scrollContainerRef.current = scrollContainer

                const nextContext = extractSentenceContext(range)
                const clipRect =
                    scrollContainer?.getBoundingClientRect() ?? null
                const nextCoords = clampPopoverPosition(
                    rect,
                    undefined,
                    clipRect
                )

                const cached = getClientCache(cleanText, nextContext)

                setSelectedText(cleanText)
                setContextSentence(nextContext)
                setCoords(nextCoords)
                setLookupData(cached ?? null)
                setLookupError(null)
                setShowDeckPicker(false)
                setFlashcardStatus('idle')
                setFlashcardMsg(null)
                setPronSaved(false)
                setPronError(null)

                if (cached) {
                    setLookupLoading(false)
                    return
                }

                const reqId = ++lookupRequestIdRef.current
                setLookupLoading(true)
                try {
                    const data = await lookupDictionary(cleanText, nextContext)
                    if (lookupRequestIdRef.current !== reqId) return
                    setClientCache(cleanText, nextContext, data)
                    setLookupData(data)
                } catch {
                    if (lookupRequestIdRef.current !== reqId) return
                    setLookupError(
                        'Chưa tìm thấy mục từ điển đầy đủ, bạn vẫn có thể nghe phát âm hoặc lưu từ.'
                    )
                } finally {
                    if (lookupRequestIdRef.current === reqId) {
                        setLookupLoading(false)
                    }
                }
            }, 25)
        },
        [scopeSelector]
    )

    // Dismiss on Escape / outside click & slide tooltip seamlessly on any scroll or resize
    useEffect(() => {
        if (!selectedText) return

        const onKeyDown = (e: KeyboardEvent) => {
            if (e.key === 'Escape') {
                closePopover()
            }
        }

        const onMouseDown = (e: MouseEvent) => {
            const target = e.target
            if (
                target instanceof Element &&
                target.closest('[data-selection-popover="true"]')
            ) {
                return
            }
            closePopover()
        }

        const schedulePositionSync = (event?: Event) => {
            if (
                event?.target instanceof Element &&
                event.target.closest('[data-selection-popover="true"]')
            ) {
                return
            }
            if (rafIdRef.current !== null) return
            rafIdRef.current = window.requestAnimationFrame(() => {
                rafIdRef.current = null
                syncPositionFromRange()
            })
        }

        window.addEventListener('keydown', onKeyDown)
        document.addEventListener('mousedown', onMouseDown)
        window.addEventListener('scroll', schedulePositionSync, {
            capture: true,
            passive: true,
        })
        window.addEventListener('resize', schedulePositionSync, {
            passive: true,
        })

        return () => {
            window.removeEventListener('keydown', onKeyDown)
            document.removeEventListener('mousedown', onMouseDown)
            window.removeEventListener('scroll', schedulePositionSync, {
                capture: true,
            })
            window.removeEventListener('resize', schedulePositionSync)
            if (rafIdRef.current !== null) {
                window.cancelAnimationFrame(rafIdRef.current)
                rafIdRef.current = null
            }
        }
    }, [selectedText, closePopover, syncPositionFromRange])

    // Re-clamp once popover height changes after lookup completes or deck picker opens
    useEffect(() => {
        if (!selectedText) return
        const id = window.requestAnimationFrame(() => {
            syncPositionFromRange()
        })
        return () => window.cancelAnimationFrame(id)
    }, [selectedText, lookupLoading, showDeckPicker, syncPositionFromRange])

    useEffect(() => {
        return () => {
            if (selectionTimerRef.current !== null) {
                window.clearTimeout(selectionTimerRef.current)
            }
            if (audioRef.current) {
                audioRef.current.pause()
            }
        }
    }, [])

    const handlePlayPronunciation = (accent: 'US' | 'UK') => {
        if (!selectedText) return

        if (audioRef.current) {
            audioRef.current.pause()
            audioRef.current = null
        }

        const speakFallback = () => {
            if (
                typeof window === 'undefined' ||
                !('speechSynthesis' in window)
            ) {
                setIsSpeaking(null)
                return
            }
            window.speechSynthesis.cancel()
            const utter = new SpeechSynthesisUtterance(selectedText)
            utter.lang = accent === 'UK' ? 'en-GB' : 'en-US'
            utter.rate = 0.92
            utter.onend = () => setIsSpeaking(null)
            utter.onerror = () => setIsSpeaking(null)
            setIsSpeaking(accent)
            window.speechSynthesis.speak(utter)
        }

        const mp3Url = lookupData?.audio_url
        if (accent === 'US' && mp3Url) {
            try {
                const audio = new Audio(mp3Url)
                audioRef.current = audio
                setIsSpeaking(accent)
                audio.onended = () => setIsSpeaking(null)
                audio.onerror = () => speakFallback()
                void audio.play().catch(() => speakFallback())
                return
            } catch {
                speakFallback()
                return
            }
        }

        speakFallback()
    }

    const handleOpenFlashcardPicker = async () => {
        if (showDeckPicker) {
            setShowDeckPicker(false)
            return
        }
        setShowDeckPicker(true)
        setFlashcardErrorReset()
        setDecksLoading(true)
        try {
            const res = await getDeckList({ limit: 50 })
            const mine = res.decks.filter(
                (deck) => !user?.id || deck.createdBy === user.id
            )
            setOwnedDecks(mine)
            if (mine.length > 0) {
                const preferred =
                    mine.find((d) => d.title === DEFAULT_DECK_TITLE) ?? mine[0]
                setSelectedDeckId(preferred.id)
            } else {
                setSelectedDeckId('')
            }
        } catch {
            setOwnedDecks([])
            setSelectedDeckId('')
        } finally {
            setDecksLoading(false)
        }
    }

    const setFlashcardErrorReset = () => {
        setFlashcardStatus('idle')
        setFlashcardMsg(null)
    }

    const handleSaveToFlashcard = async () => {
        if (!selectedText || savingFlashcard) return
        setSavingFlashcard(true)
        setFlashcardErrorReset()

        try {
            let targetDeckId = selectedDeckId
            if (!targetDeckId) {
                const createdDeck = await createDeck({
                    title: DEFAULT_DECK_TITLE,
                    description:
                        'Từ và cụm từ được lưu trực tiếp khi xem kết quả bài thi IELTS',
                    topic_tag: 'ielts',
                    is_public: false,
                })
                targetDeckId = createdDeck.id
                setOwnedDecks((prev) => [createdDeck, ...prev])
                setSelectedDeckId(createdDeck.id)
            }

            const ipaValue =
                lookupData?.ipa_us ||
                lookupData?.ipa ||
                lookupData?.ipa_uk ||
                null
            const normalizedWordType = normalizeBackendWordType(
                lookupData?.word_type,
                selectedText
            )

            await createCard(targetDeckId, {
                word: selectedText,
                ipa: ipaValue,
                word_type: normalizedWordType,
                definition_vi: lookupData?.definition_vi || null,
                definition_en: lookupData?.definition_en || null,
                example_sentence:
                    lookupData?.example_sentence || contextSentence || null,
            })

            await queryClient.invalidateQueries({
                queryKey: ['flashcard-decks'],
            })
            setFlashcardStatus('saved')
            setFlashcardMsg('Đã thêm vào bộ Flashcard')
        } catch (err: unknown) {
            const httpErr = err as HttpStatusError
            if (httpErr?.status === 409) {
                setFlashcardStatus('duplicate')
                setFlashcardMsg('Từ này đã có sẵn trong bộ thẻ đã chọn')
            } else {
                setFlashcardStatus('error')
                setFlashcardMsg(
                    err instanceof Error
                        ? err.message
                        : 'Không thể lưu vào Flashcard'
                )
            }
        } finally {
            setSavingFlashcard(false)
        }
    }

    const handleSavePronunciation = async () => {
        if (!selectedText || savingPron) return
        setSavingPron(true)
        setPronError(null)
        try {
            const targetType = inferPronunciationTargetType(selectedText)
            const ipaValue =
                lookupData?.ipa_us ||
                lookupData?.ipa ||
                lookupData?.ipa_uk ||
                undefined

            await addToPronunciationWordList({
                target_text: selectedText,
                target_type: targetType,
                ipa: ipaValue,
            })

            await queryClient.invalidateQueries({
                queryKey: ['pronunciation-word-list'],
            })
            setPronSaved(true)
        } catch (err: unknown) {
            setPronError(
                err instanceof Error
                    ? err.message
                    : 'Không thể lưu vào danh sách luyện phát âm'
            )
        } finally {
            setSavingPron(false)
        }
    }

    const pronTargetType = selectedText
        ? inferPronunciationTargetType(selectedText)
        : 'word'

    const popoverPortal =
        selectedText && coords && typeof document !== 'undefined'
            ? createPortal(
                  <div
                      ref={popoverElRef}
                      role="dialog"
                      aria-label="Tra từ và lưu từ vựng"
                      data-selection-popover="true"
                      className={`${s.selectionPopover} ${
                          coords.placement === 'above'
                              ? s.selectionPopoverAbove
                              : s.selectionPopoverBelow
                      } ${coords.hidden ? s.selectionPopoverHidden : ''}`}
                      style={{
                          top: `${coords.top}px`,
                          left: `${coords.left}px`,
                      }}
                  >
                      <div className={s.popoverHeader}>
                          <div className={s.popoverTitleCol}>
                              <div className={s.popoverWordRow}>
                                  <span className={s.popoverWordText}>
                                      {lookupData?.word || selectedText}
                                  </span>
                                  {lookupData?.word_type && (
                                      <span className={s.popoverWordTypeBadge}>
                                          {lookupData.word_type}
                                      </span>
                                  )}
                              </div>

                              {(lookupData?.ipa_us ||
                                  lookupData?.ipa_uk ||
                                  lookupData?.ipa) && (
                                  <div className={s.popoverIpaRow}>
                                      {(lookupData.ipa_us ||
                                          lookupData.ipa) && (
                                          <button
                                              type="button"
                                              onClick={() =>
                                                  handlePlayPronunciation('US')
                                              }
                                              className={`${s.popoverAudioBtn} ${
                                                  isSpeaking === 'US'
                                                      ? s.popoverAudioBtnActive
                                                      : ''
                                              }`}
                                              aria-label="Nghe phát âm giọng Mỹ"
                                          >
                                              <Volume2Icon size={13} />
                                              <span>
                                                  US /
                                                  {lookupData.ipa_us ||
                                                      lookupData.ipa}
                                                  /
                                              </span>
                                          </button>
                                      )}
                                      {lookupData.ipa_uk && (
                                          <button
                                              type="button"
                                              onClick={() =>
                                                  handlePlayPronunciation('UK')
                                              }
                                              className={`${s.popoverAudioBtn} ${
                                                  isSpeaking === 'UK'
                                                      ? s.popoverAudioBtnActive
                                                      : ''
                                              }`}
                                              aria-label="Nghe phát âm giọng Anh"
                                          >
                                              <Volume2Icon size={13} />
                                              <span>
                                                  UK /{lookupData.ipa_uk}/
                                              </span>
                                          </button>
                                      )}
                                  </div>
                              )}
                          </div>

                          <div className={s.popoverHeaderControls}>
                              <button
                                  type="button"
                                  onClick={() => handlePlayPronunciation('US')}
                                  className={`${s.popoverSpeakCircleBtn} ${
                                      isSpeaking ? s.popoverAudioBtnActive : ''
                                  }`}
                                  title="Nghe phát âm"
                                  aria-label="Nghe phát âm cụm từ đã chọn"
                              >
                                  <Volume2Icon size={15} />
                              </button>
                              <button
                                  type="button"
                                  onClick={closePopover}
                                  className={s.popoverCloseBtn}
                                  aria-label="Đóng hộp tra từ"
                              >
                                  <XIcon size={14} />
                              </button>
                          </div>
                      </div>

                      <div className={s.popoverBody}>
                          {lookupLoading ? (
                              <div className={s.popoverLoadingLines}>
                                  <div className={s.popoverShimmerLine} />
                                  <div className={s.popoverShimmerLineShort} />
                              </div>
                          ) : (
                              <>
                                  {lookupData?.definition_vi && (
                                      <p className={s.popoverMeaningVi}>
                                          {lookupData.definition_vi}
                                      </p>
                                  )}
                                  {lookupData?.definition_en && (
                                      <p className={s.popoverMeaningEn}>
                                          {lookupData.definition_en}
                                      </p>
                                  )}
                                  {lookupData?.example_sentence && (
                                      <p className={s.popoverExample}>
                                          “{lookupData.example_sentence}”
                                      </p>
                                  )}
                                  {lookupError && (
                                      <p className={s.popoverFallbackHint}>
                                          {lookupError}
                                      </p>
                                  )}
                              </>
                          )}
                      </div>

                      <div className={s.popoverActionsRow}>
                          <button
                              type="button"
                              onClick={handleOpenFlashcardPicker}
                              className={`${s.popoverActionBtn} ${
                                  flashcardStatus === 'saved'
                                      ? s.popoverActionDone
                                      : ''
                              }`}
                          >
                              <BookmarkPlusIcon size={14} />
                              <span>
                                  {flashcardStatus === 'saved'
                                      ? 'Đã lưu Flashcard'
                                      : 'Thêm vào Flashcard'}
                              </span>
                          </button>

                          <button
                              type="button"
                              onClick={handleSavePronunciation}
                              disabled={savingPron || pronSaved}
                              className={`${s.popoverActionBtn} ${s.popoverActionSecondary} ${
                                  pronSaved ? s.popoverActionDone : ''
                              }`}
                          >
                              {pronSaved ? (
                                  <CheckCircleIcon size={14} />
                              ) : (
                                  <Volume2Icon size={14} />
                              )}
                              <span>
                                  {savingPron
                                      ? 'Đang lưu...'
                                      : pronSaved
                                        ? 'Đã lưu luyện âm'
                                        : 'Lưu list luyện phát âm'}
                              </span>
                          </button>
                      </div>

                      {showDeckPicker && (
                          <div className={s.popoverDeckBar}>
                              {decksLoading ? (
                                  <span className={s.popoverDeckHint}>
                                      Đang tải danh sách bộ thẻ...
                                  </span>
                              ) : (
                                  <>
                                      {ownedDecks.length > 0 ? (
                                          <select
                                              value={selectedDeckId}
                                              onChange={(e) =>
                                                  setSelectedDeckId(
                                                      e.target.value
                                                  )
                                              }
                                              className={s.popoverDeckSelect}
                                              aria-label="Chọn bộ Flashcard"
                                          >
                                              {ownedDecks.map((deck) => (
                                                  <option
                                                      key={deck.id}
                                                      value={deck.id}
                                                  >
                                                      {deck.title} (
                                                      {deck.cardCount} thẻ)
                                                  </option>
                                              ))}
                                          </select>
                                      ) : (
                                          <span className={s.popoverDeckHint}>
                                              Tạo bộ thẻ mới: “
                                              {DEFAULT_DECK_TITLE}”
                                          </span>
                                      )}

                                      <button
                                          type="button"
                                          onClick={handleSaveToFlashcard}
                                          disabled={savingFlashcard}
                                          className={s.popoverDeckConfirmBtn}
                                      >
                                          {savingFlashcard
                                              ? 'Đang lưu...'
                                              : ownedDecks.length > 0
                                                ? 'Lưu thẻ'
                                                : 'Tạo & Lưu'}
                                      </button>
                                  </>
                              )}

                              {flashcardMsg && (
                                  <p
                                      className={
                                          flashcardStatus === 'error'
                                              ? s.popoverFeedbackErr
                                              : s.popoverFeedbackOk
                                      }
                                  >
                                      {flashcardMsg}
                                  </p>
                              )}
                          </div>
                      )}

                      {(pronSaved || pronError) && (
                          <div className={s.popoverBottomNote}>
                              {pronError ? (
                                  <span className={s.popoverFeedbackErr}>
                                      {pronError}
                                  </span>
                              ) : (
                                  <Link
                                      to={buildPracticeLink(
                                          selectedText,
                                          pronTargetType
                                      )}
                                      className={s.popoverPracticeLink}
                                  >
                                      <span>Mở phòng luyện phát âm ngay</span>
                                      <ExternalLinkIcon size={13} />
                                  </Link>
                              )}
                          </div>
                      )}
                  </div>,
                  document.body
              )
            : null

    return (
        <section
            ref={containerRef}
            className={className}
            aria-label={ariaLabel}
            onMouseUp={(e) => handleSelectionEnd(e.target)}
            onKeyUp={(e) => handleSelectionEnd(e.target)}
        >
            {children}
            {popoverPortal}
        </section>
    )
}

export default TextSelectionLookupPopover
