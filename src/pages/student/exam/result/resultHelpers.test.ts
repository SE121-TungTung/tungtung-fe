import { describe, expect, it } from 'vitest'
import {
    AttemptStatus,
    QuestionType,
    SkillArea,
    type AttemptDetail,
    type QuestionResultDetail,
} from '@/types/test.types'
import {
    buildQuestionChatbotPrompt,
    classifyObjectiveStatus,
    computeBandDisplay,
    computeObjectiveSummary,
    computeQuestionTypeStats,
    countWords,
    detectQuestionSkill,
    extractRubricEntries,
    extractUserAnswerText,
    extractWeakPronunciationWords,
    findEvidenceInPassage,
    formatDuration,
    inferPronunciationTargetType,
    normalizeBackendWordType,
    normalizePronunciationScore,
    normalizeUkUsSpelling,
    parseLegacyWritingCorrections,
    splitPassageIntoParagraphs,
} from './resultHelpers'

function makeDetail(
    overrides: Partial<QuestionResultDetail> = {}
): QuestionResultDetail {
    return {
        questionId: 'q-1',
        questionText: 'Sample question',
        questionType: QuestionType.MULTIPLE_CHOICE,
        userAnswer: null,
        responseData: null,
        audioResponseUrl: null,
        isCorrect: null,
        autoGraded: true,
        pointsEarned: 0,
        maxPoints: 1,
        bandScore: null,
        rubricScores: null,
        aiPointsEarned: null,
        aiBandScore: null,
        aiRubricScores: null,
        aiFeedback: null,
        teacherPointsEarned: null,
        teacherBandScore: null,
        teacherRubricScores: null,
        teacherFeedback: null,
        timeSpentSeconds: null,
        flaggedForReview: false,
        ...overrides,
    }
}

describe('resultHelpers', () => {
    it('detects skill accurately from skillArea, questionType, or media context', () => {
        expect(
            detectQuestionSkill(makeDetail({ skillArea: SkillArea.LISTENING }))
        ).toBe('listening')
        expect(
            detectQuestionSkill(
                makeDetail({ questionType: QuestionType.WRITING_TASK_2 })
            )
        ).toBe('writing')
        expect(
            detectQuestionSkill(
                makeDetail({ questionType: QuestionType.SPEAKING_PART_1 })
            )
        ).toBe('speaking')
        expect(
            detectQuestionSkill(
                makeDetail({ audioUrl: 'https://cdn.example.com/q.mp3' })
            )
        ).toBe('listening')
        expect(detectQuestionSkill(makeDetail())).toBe('reading')
    })

    it('formats durations cleanly across seconds, minutes, and hours', () => {
        expect(formatDuration(null)).toBe('--')
        expect(formatDuration(65)).toBe('01:05')
        expect(formatDuration(3661)).toBe('01:01:01')
    })

    it('extracts answers from userAnswer or responseData.selected and classifies statuses', () => {
        const qCorrect = makeDetail({
            responseData: { selected: ['A', 'C'] },
            isCorrect: true,
        })
        const qWrong = makeDetail({ userAnswer: 'False', isCorrect: false })
        const qSkip = makeDetail({ userAnswer: '', isCorrect: false })

        expect(extractUserAnswerText(qCorrect)).toBe('A, C')
        expect(classifyObjectiveStatus(qCorrect)).toBe('correct')
        expect(classifyObjectiveStatus(qWrong)).toBe('incorrect')
        expect(classifyObjectiveStatus(qSkip)).toBe('unanswered')

        const summary = computeObjectiveSummary([qCorrect, qWrong, qSkip])
        expect(summary).toEqual({
            total: 3,
            correct: 1,
            incorrect: 1,
            unanswered: 1,
            accuracyPct: 33,
        })
    })

    it('computes per-question-type stats and marks the weakest type', () => {
        const stats = computeQuestionTypeStats([
            makeDetail({
                questionId: '1',
                questionType: QuestionType.MULTIPLE_CHOICE,
                userAnswer: 'A',
                isCorrect: true,
            }),
            makeDetail({
                questionId: '2',
                questionType: QuestionType.TRUE_FALSE_NOT_GIVEN,
                userAnswer: 'FALSE',
                isCorrect: false,
            }),
            makeDetail({
                questionId: '3',
                questionType: QuestionType.TRUE_FALSE_NOT_GIVEN,
                userAnswer: 'NOT GIVEN',
                isCorrect: false,
            }),
        ])

        const tfng = stats.find(
            (s) => s.questionType === QuestionType.TRUE_FALSE_NOT_GIVEN
        )
        const mcq = stats.find(
            (s) => s.questionType === QuestionType.MULTIPLE_CHOICE
        )
        expect(tfng?.isWeakest).toBe(true)
        expect(mcq?.isWeakest).toBe(false)
    })

    it('resolves official band or falls back to AI question average rounded to 0.5', () => {
        const baseAttempt: AttemptDetail = {
            id: 'att-1',
            testId: 't-1',
            testTitle: 'Writing Mock',
            studentId: 'u-1',
            attemptNumber: 1,
            startedAt: '2026-11-25T10:00:00Z',
            submittedAt: '2026-11-25T10:40:00Z',
            timeTakenSeconds: 2400,
            totalScore: 0,
            percentageScore: 0,
            bandScore: null,
            passed: null,
            status: AttemptStatus.SUBMITTED,
            gradedBy: null,
            gradedAt: null,
            aiFeedback: null,
            teacherFeedback: null,
            details: [
                makeDetail({ aiBandScore: 6.5 }),
                makeDetail({ questionId: 'q-2', aiBandScore: 7.0 }),
            ],
        }

        expect(computeBandDisplay(baseAttempt)).toEqual({
            value: 7.0,
            source: 'ai',
            label: 'Band AI đề xuất',
        })

        expect(computeBandDisplay({ ...baseAttempt, bandScore: 7.5 })).toEqual({
            value: 7.5,
            source: 'official',
            label: 'Band IELTS chính thức',
        })
    })

    it('extracts writing & speaking rubric entries with camelCase/snake_case + shortFeedback', () => {
        const writing = makeDetail({
            questionType: QuestionType.WRITING_TASK_1,
            aiRubricScores: {
                taskResponse: 6.5,
                coherence_cohesion: 7.0,
                lexicalResource: 6.5,
                grammatical_range: 6.0,
            },
            responseData: {
                short_feedback: {
                    'Task Achievement': 'Summarized key trends accurately.',
                },
            },
        })

        const entries = extractRubricEntries(writing, 'writing')
        expect(entries).toHaveLength(4)
        expect(entries[0]).toMatchObject({
            shortCode: 'TA',
            label: 'Task Achievement',
            score: 6.5,
            shortFeedback: 'Summarized key trends accurately.',
        })
    })

    it('parses legacy markdown writing corrections safely', () => {
        const md = `
1. **Specific Corrections**:
- *Original: "The data shows an increase." -> Better: "The data illustrates a significant upward trend." (Explanation: Use more precise academic vocabulary).*
- Original: "people went up" -> Correction: "the figure rose" (Explanation: Avoid informal phrasal verbs)
`
        const parsed = parseLegacyWritingCorrections(md)
        expect(parsed).toHaveLength(2)
        expect(parsed[0].original).toBe('The data shows an increase.')
        expect(parsed[0].corrected).toBe(
            'The data illustrates a significant upward trend.'
        )
        expect(parsed[1].explanation).toBe('Avoid informal phrasal verbs')
    })

    it('normalizes legacy 0-10 and modern 0-100 pronunciation word scores and counts words', () => {
        expect(normalizePronunciationScore(3)).toBe(30)
        expect(normalizePronunciationScore(8.5)).toBe(85)
        expect(normalizePronunciationScore(92)).toBe(92)
        expect(countWords('  one   two three ')).toBe(3)
        expect(countWords('')).toBe(0)
    })

    it('splits reading passage into paragraphs with exact offsets and labels', () => {
        const passage =
            'A  Solar microgrids have reshaped rural electrification.\n\nB   Battery storage dropped significantly in price after 2020.'
        const paras = splitPassageIntoParagraphs(passage)

        expect(paras).toHaveLength(2)
        expect(paras[0].label).toBe('Đoạn A')
        expect(paras[1].label).toBe('Đoạn B')
        expect(passage.slice(paras[0].startOffset, paras[0].endOffset)).toBe(
            paras[0].text
        )
        expect(passage.slice(paras[1].startOffset, paras[1].endOffset)).toBe(
            paras[1].text
        )
    })

    it('locates evidence via explicit quote, quoted explanation, and keyword overlap fallback', () => {
        const passage = [
            'Early bicycles were heavy wooden machines with no pedals.',
            'In 1885, John Kemp Starley introduced the Rover safety bicycle with equal-sized wheels and a chain drive.',
        ].join('\n\n')

        const exactAi = findEvidenceInPassage({
            passageContent: passage,
            explicitQuote:
                'John Kemp Starley introduced the Rover safety bicycle with equal-sized wheels',
        })
        expect(exactAi?.confidence).toBe('exact')
        expect(exactAi?.paragraphIndex).toBe(1)
        expect(exactAi?.paragraphLabel).toBe('Đoạn 2')

        const fromAuthorExpl = findEvidenceInPassage({
            passageContent: passage,
            explanation:
                'Theo đoạn 1: "Early bicycles were heavy wooden machines with no pedals." nên phương án này đúng.',
        })
        expect(fromAuthorExpl?.confidence).toBe('exact')
        expect(fromAuthorExpl?.paragraphIndex).toBe(0)

        const inferred = findEvidenceInPassage({
            passageContent: passage,
            questionText: 'Who invented the Rover bicycle with a chain drive?',
            correctAnswerText: 'John Kemp Starley',
        })
        expect(inferred?.confidence).toBe('inferred')
        expect(inferred?.paragraphIndex).toBe(1)
        expect(inferred?.matchedKeywords.length).toBeGreaterThan(0)

        const miss = findEvidenceInPassage({
            passageContent: passage,
            questionText: 'Completely unrelated astronomy question?',
            correctAnswerText: 'Neptune',
        })
        expect(miss).toBeNull()
    })

    it('normalizes dictionary word types for backend flashcard enum and infers pronunciation target type', () => {
        expect(normalizeBackendWordType('adj', 'resilient')).toBe('adjective')
        expect(normalizeBackendWordType('phrasal verb', 'carry out')).toBe(
            'phrase'
        )
        expect(normalizeBackendWordType('idiom', 'break the ice')).toBe(
            'phrase'
        )
        expect(normalizeBackendWordType('unknown', 'carbon footprint')).toBe(
            'phrase'
        )
        expect(normalizeBackendWordType('unknown', 'mitigate')).toBeNull()

        expect(inferPronunciationTargetType('mitigate')).toBe('word')
        expect(inferPronunciationTargetType('renewable energy grid')).toBe(
            'phrase'
        )
        expect(
            inferPronunciationTargetType(
                'Urban gardens have strengthened neighborhood supply chains.'
            )
        ).toBe('sentence')
    })

    it('builds a contextual chatbot handoff prompt containing question, answer, and evidence', () => {
        const prompt = buildQuestionChatbotPrompt({
            skillLabel: 'Reading',
            questionNumber: 4,
            detail: makeDetail({
                questionId: 'q-4',
                questionType: QuestionType.TRUE_FALSE_NOT_GIVEN,
                passageTitle: 'The Antikythera Mechanism',
                questionText: 'Stais found the gears immediately in 1901.',
            }),
            userAnswerFormatted: 'TRUE',
            correctAnswerFormatted: 'FALSE',
            evidenceQuote:
                'It was not until 1902 that archaeologist Valerios Stais noticed a gear.',
            existingExplanation: 'Trong bài nêu rõ năm 1902 mới phát hiện.',
        })

        expect(prompt).toContain('Reading')
        expect(prompt).toContain('Câu 4')
        expect(prompt).toContain('The Antikythera Mechanism')
        expect(prompt).toContain('Câu trả lời của mình: TRUE')
        expect(prompt).toContain('Đáp án đúng: FALSE')
        expect(prompt).toContain('Valerios Stais')
    })

    it('locates exact Island Transport $49.99 line without splitting decimal or matching "the"', () => {
        const transcript = [
            'Brian: Welcome to Island Transport. How can I help you?',
            'Customer: I want to rent a motor scooter for the day.',
            'Brian: Daily, it’s $49.99. That includes a full tank of petrol, but you need to fill it up before you bring it back.',
            'Customer: That sounds reasonable. What about E-Bikes?',
            'Brian: To be honest, a lot of our customers these days prefer E-Bikes to motor scooters, because they are so quiet and peaceful. On some E-Bikes, the battery is really heavy, but on these bikes it is nice and light.',
        ].join('\n\n')

        const match = findEvidenceInPassage({
            passageContent: transcript,
            questionText: 'Motor scooter: [_______] per day',
            correctAnswerText: '49.99',
            questionOrder: 1,
            totalQuestionsInPart: 10,
        })

        expect(match).not.toBeNull()
        expect(match?.paragraphIndex).toBe(2)
        expect(match?.quote).toContain('$49.99.')
        expect(match?.matchedKeywords).toContain('49.99')
        expect(match?.matchedKeywords).not.toContain('the')
        expect(match?.matchedKeywords).not.toContain('per')
    })

    it('handles spelled-out codes, UK/US spelling, comma numbers, dates, and abbreviations', () => {
        expect(normalizeUkUsSpelling('behaviour')).toBe('behavior')
        expect(normalizeUkUsSpelling('fertiliser')).toBe('fertilizer')
        expect(normalizeUkUsSpelling('organise')).toBe('organize')

        const transcript = [
            'Clerk: Your booking reference is F-R-E-9-9-2 and Mr. Smith arrives at 9 a.m. on 14 November.',
            'Scientist: Aggressive behavior was recorded when fertilizer levels reached 1,200 units.',
        ].join('\n\n')

        const codeHit = findEvidenceInPassage({
            passageContent: transcript,
            questionText: 'Booking code: [_______]',
            correctAnswerText: 'FRE992',
        })
        expect(codeHit?.paragraphIndex).toBe(0)
        expect(codeHit?.quote).toContain('Mr. Smith arrives at 9 a.m.')

        const dateHit = findEvidenceInPassage({
            passageContent: transcript,
            questionText: 'Arrival date: [_______]',
            correctAnswerText: '14th November',
        })
        expect(dateHit?.paragraphIndex).toBe(0)

        const ukUsHit = findEvidenceInPassage({
            passageContent: transcript,
            questionText: 'Which reaction increased with fertiliser?',
            correctAnswerText: 'aggressive behaviour',
        })
        expect(ukUsHit?.paragraphIndex).toBe(1)
        expect(ukUsHit?.matchedKeywords).toContain('behavior')

        const commaHit = findEvidenceInPassage({
            passageContent: transcript,
            questionText: 'Threshold units: [_______]',
            correctAnswerText: '1200',
        })
        expect(commaHit?.paragraphIndex).toBe(1)
    })

    it('matches single-digit answers, May dates, multi-comma numbers, short turns, and non-UK -ise words', () => {
        expect(normalizeUkUsSpelling('exercise')).toBe('exercise')
        expect(normalizeUkUsSpelling('surprise')).toBe('surprise')

        const transcript = [
            'Clerk: Your room is number 3 right next to the lift on the ground floor.',
            'Cost: $49.99.',
            'Guide: The deadline is 5th May and the budget is $1,200,000 for the whole year (e.g. staffing).',
            'Spell: B-A-T-T-E-N-B-U-R-G is our hotel name and reference is 0 5 4 4 3 C H I 7 7 1.',
            'Host: The kayak rental is $49.99 per day too.',
        ].join('\n\n')

        const roomHit = findEvidenceInPassage({
            passageContent: transcript,
            questionText: 'Room number: [_______]',
            correctAnswerText: '3',
        })
        expect(roomHit?.paragraphIndex).toBe(0)

        const mayHit = findEvidenceInPassage({
            passageContent: transcript,
            questionText: 'Deadline: [_______]',
            correctAnswerText: '5th May',
        })
        expect(mayHit?.paragraphIndex).toBe(2)

        const bigNumHit = findEvidenceInPassage({
            passageContent: transcript,
            questionText: 'Annual budget: [_______]',
            correctAnswerText: '1200000',
        })
        expect(bigNumHit?.paragraphIndex).toBe(2)
        expect(bigNumHit?.quote).toContain('(e.g. staffing).')

        const spelledHit = findEvidenceInPassage({
            passageContent: transcript,
            questionText: 'Hotel name: [_______]',
            correctAnswerText: 'Battenburg',
        })
        expect(spelledHit?.paragraphIndex).toBe(3)

        const spacedCodeHit = findEvidenceInPassage({
            passageContent: transcript,
            questionText: 'Policy reference: [_______]',
            correctAnswerText: '05443CHI771',
        })
        expect(spacedCodeHit?.paragraphIndex).toBe(3)

        const shortTurnHit = findEvidenceInPassage({
            passageContent: 'Cost: $49.99.',
            questionText: 'Cost: [_______]',
            correctAnswerText: '49.99',
        })
        expect(shortTurnHit?.quote).toBe('Cost: $49.99.')

        // Disambiguate two identical $49.99 lines using preserved form label ("kayak")
        const disambiguated = findEvidenceInPassage({
            passageContent: transcript,
            questionText: 'Kayak: [_______] per day',
            correctAnswerText: '49.99',
        })
        expect(disambiguated?.paragraphIndex).toBe(4)
    })

    it('extracts and deduplicates weak pronunciation words sorted by lowest score', () => {
        const details = [
            makeDetail({
                questionId: 'sp-1',
                questionType: QuestionType.SPEAKING_PART_1,
                responseData: {
                    pronunciation_breakdown: [
                        {
                            word: 'Think,',
                            score: 4.5, // legacy 0-10 -> 45
                            is_correct: false,
                            phonemes_expected: 'θɪŋk',
                            phonemes_actual: 'tɪŋk',
                        },
                        {
                            word: 'think',
                            score: 60, // duplicate, higher score -> keep 45
                            is_correct: false,
                            phonemes_expected: 'θɪŋk',
                            phonemes_actual: 'sɪŋk',
                        },
                        {
                            word: 'clear',
                            score: 92,
                            is_correct: true,
                            phonemes_expected: 'klɪə',
                            phonemes_actual: 'klɪə',
                        },
                        {
                            word: 'environment',
                            score: 62,
                            is_correct: false,
                            phonemes_expected: 'ɪnˈvaɪrənmənt',
                            phonemes_actual: 'ɪnˈvaɪmənt',
                        },
                        {
                            word: 'a',
                            score: 20,
                            is_correct: false,
                            phonemes_expected: 'ə',
                            phonemes_actual: 'a',
                        },
                    ],
                },
            }),
        ]

        const weak = extractWeakPronunciationWords(details, 8)
        expect(weak.map((w) => w.word)).toEqual(['Think', 'environment'])
        expect(weak[0].normalizedScore).toBe(45)
        expect(weak[1].normalizedScore).toBe(62)
    })
})
