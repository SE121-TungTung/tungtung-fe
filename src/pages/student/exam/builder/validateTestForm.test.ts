import { describe, it, expect, vi } from 'vitest'
import {
    validateTestForm,
    collectTestValidationIssues,
    collectTestReviewWarnings,
} from './validateTestForm'
import {
    SkillArea,
    QuestionType,
    type TestSectionCreatePayload,
} from '@/types/test.types'
import type { TestBasicInfo } from './types'
import { resolvePassageSelectionSnippet } from './types'

describe('validateTestForm', () => {
    const validBasicInfo: TestBasicInfo = {
        title: 'IELTS Academic Reading & Listening',
        description: 'Test Description',
        instructions: '',
        testType: null,
        timeLimitMinutes: 60,
        passingScore: 50,
        maxAttempts: 1,
        randomizeQuestions: false,
        showResultsImmediately: true,
        aiGradingEnabled: false,
        startTime: '',
        endTime: '',
    }

    const createValidSection = (
        skill: SkillArea = SkillArea.READING
    ): TestSectionCreatePayload => ({
        name: 'Section 1',
        skill_area: skill,
        time_limit_minutes: 60,
        order_number: 0,
        parts: [
            {
                name: 'Part 1',
                order_number: 0,
                passage: {
                    title: 'Passage 1',
                    content_type:
                        skill === SkillArea.LISTENING
                            ? 'listening_audio'
                            : 'reading_passage',
                    text_content: 'Some passage content here...',
                    audio_url:
                        skill === SkillArea.LISTENING
                            ? 'https://cdn.example.com/audio.mp3'
                            : undefined,
                },
                question_groups: [
                    {
                        name: 'Group 1',
                        instructions: 'Choose True/False/Not Given',
                        question_type: QuestionType.TRUE_FALSE_NOT_GIVEN,
                        order_number: 0,
                        questions: [
                            {
                                title: 'Q1',
                                question_text: 'Is the passage about history?',
                                question_type:
                                    QuestionType.TRUE_FALSE_NOT_GIVEN,
                                skill_area: skill,
                                options: [],
                                correct_answer: 'TRUE',
                            },
                        ],
                    },
                ],
            },
        ],
    })

    it('fails when title is empty or only whitespace', () => {
        const alertFn = vi.fn()
        const result = validateTestForm(
            { ...validBasicInfo, title: '   ' },
            [createValidSection()],
            alertFn
        )

        expect(result).toBe(false)
        expect(alertFn).toHaveBeenCalledWith('Vui lòng nhập tiêu đề bài thi')
    })

    it('fails when there are no sections in the test', () => {
        const alertFn = vi.fn()
        const result = validateTestForm(validBasicInfo, [], alertFn)

        expect(result).toBe(false)
        expect(alertFn).toHaveBeenCalledWith('Vui lòng thêm ít nhất 1 section')
    })

    it('fails when a section has no parts', () => {
        const alertFn = vi.fn()
        const sectionWithoutParts: TestSectionCreatePayload = {
            name: 'Empty Section',
            skill_area: SkillArea.READING,
            time_limit_minutes: 30,
            order_number: 0,
            parts: [],
        }

        const result = validateTestForm(
            validBasicInfo,
            [sectionWithoutParts],
            alertFn
        )

        expect(result).toBe(false)
        expect(alertFn).toHaveBeenCalledWith(
            'Section "Empty Section" chưa có part nào'
        )
    })

    it('fails when a part has missing passage text', () => {
        const alertFn = vi.fn()
        const section = createValidSection()
        section.parts[0].passage = {
            title: 'Empty Passage',
            content_type: 'reading_passage',
            text_content: '  ',
        }

        const result = validateTestForm(validBasicInfo, [section], alertFn)

        expect(result).toBe(false)
        expect(alertFn).toHaveBeenCalledWith(
            'Part "Part 1" chưa có nội dung passage'
        )
    })

    it('fails when Listening section part is missing audio URL', () => {
        const alertFn = vi.fn()
        const listeningSection = createValidSection(SkillArea.LISTENING)
        listeningSection.parts[0].passage!.audio_url = ''

        const result = validateTestForm(
            validBasicInfo,
            [listeningSection],
            alertFn
        )

        expect(result).toBe(false)
        expect(alertFn).toHaveBeenCalledWith(
            'Part "Part 1" (Listening) chưa có audio URL'
        )
    })

    it('fails when a part has no question groups', () => {
        const alertFn = vi.fn()
        const section = createValidSection()
        section.parts[0].question_groups = []

        const result = validateTestForm(validBasicInfo, [section], alertFn)

        expect(result).toBe(false)
        expect(alertFn).toHaveBeenCalledWith(
            'Part "Part 1" chưa có question group nào'
        )
    })

    it('fails when a question group has no questions', () => {
        const alertFn = vi.fn()
        const section = createValidSection()
        section.parts[0].question_groups[0].questions = []

        const result = validateTestForm(validBasicInfo, [section], alertFn)

        expect(result).toBe(false)
        expect(alertFn).toHaveBeenCalledWith(
            'Question group "Group 1" chưa có câu hỏi nào'
        )
    })

    it('fails when a question is missing question text', () => {
        const alertFn = vi.fn()
        const section = createValidSection()
        section.parts[0].question_groups[0].questions[0].question_text = '   '

        const result = validateTestForm(validBasicInfo, [section], alertFn)

        expect(result).toBe(false)
        expect(alertFn).toHaveBeenCalledWith(
            'Có câu hỏi chưa nhập nội dung trong group "Group 1"'
        )
    })

    it('succeeds and returns true when form data is completely valid', () => {
        const alertFn = vi.fn()
        const section = createValidSection()

        const result = validateTestForm(validBasicInfo, [section], alertFn)

        expect(result).toBe(true)
        expect(alertFn).not.toHaveBeenCalled()
    })

    it('resolves passage text selection snippet with matching paragraph label', () => {
        const passage =
            '(A) In 1901 Divers found a shipwreck.\n\n(B) In 1902 Stais examined the calcified block.'
        const quote = 'Stais examined the calcified block.'
        const start = passage.indexOf(quote)
        const end = start + quote.length

        const snippet = resolvePassageSelectionSnippet(passage, start, end)
        expect(snippet).not.toBeNull()
        expect(snippet?.quote).toBe(quote)
        expect(snippet?.location).toBe('Đoạn 2')
    })

    it('allows draft save when Listening part has no audio URL or empty passage', () => {
        const alertFn = vi.fn()
        const listeningSection = createValidSection(SkillArea.LISTENING)
        listeningSection.parts[0].passage = {
            title: 'Listening Draft',
            content_type: 'listening_audio',
            text_content: '',
            audio_url: '',
        }
        listeningSection.parts[0].question_groups = []

        const result = validateTestForm(
            validBasicInfo,
            [listeningSection],
            alertFn,
            'draft'
        )

        expect(result).toBe(true)
        expect(alertFn).not.toHaveBeenCalled()
    })

    it('still requires title in draft mode', () => {
        const issues = collectTestValidationIssues(
            { ...validBasicInfo, title: '  ' },
            [createValidSection()],
            'draft'
        )

        expect(issues).toHaveLength(1)
        expect(issues[0].targetId).toBe('basic-info')
    })

    it('allows Listening publish without transcript text when audio URL is present', () => {
        const alertFn = vi.fn()
        const listeningSection = createValidSection(SkillArea.LISTENING)
        listeningSection.parts[0].passage!.text_content = ''
        const result = validateTestForm(
            validBasicInfo,
            [listeningSection],
            alertFn,
            'publish'
        )
        expect(result).toBe(true)
        expect(alertFn).not.toHaveBeenCalled()
    })

    it('fails publish when objective question is missing correct_answer', () => {
        const alertFn = vi.fn()
        const section = createValidSection()
        section.parts[0].question_groups[0].questions[0].correct_answer = ''
        const issues = collectTestValidationIssues(
            validBasicInfo,
            [section],
            'publish'
        )
        expect(issues.some((i) => i.id.endsWith('-no-answer'))).toBe(true)
        expect(validateTestForm(validBasicInfo, [section], alertFn)).toBe(false)
    })

    it('fails publish when Writing Task 1 or Diagram Labeling is missing image', () => {
        const section = createValidSection(SkillArea.WRITING)
        section.parts[0].passage = {
            title: 'Task 1',
            content_type: 'reading_passage',
            text_content: 'Describe the chart.',
        }
        section.parts[0].question_groups[0].question_type =
            QuestionType.WRITING_TASK_1
        section.parts[0].question_groups[0].questions[0].question_type =
            QuestionType.WRITING_TASK_1
        const issues = collectTestValidationIssues(
            validBasicInfo,
            [section],
            'publish'
        )
        expect(issues.some((i) => i.id.endsWith('-no-image'))).toBe(true)
    })

    it('collects real-time review warnings including low confidence and type uncertainty', () => {
        const section = createValidSection()
        section.parts[0].question_groups[0].questions[0].correct_answer = ''
        section.parts[0].question_groups[0].questions[0].extra_metadata = {
            ai_review_meta: {
                confidence: 0.45,
                review_flags: ['TYPE_UNCERTAIN', 'LOW_CONFIDENCE'],
            },
        }
        const warnings = collectTestReviewWarnings([section])
        expect(warnings.some((w) => w.category === 'missing_answer')).toBe(true)
        expect(warnings.some((w) => w.category === 'type_uncertain')).toBe(true)
    })

    it('collects multiple publish issues with navigation targetIds', () => {
        const listeningSection = createValidSection(SkillArea.LISTENING)
        listeningSection.parts[0].passage!.text_content = ''
        listeningSection.parts[0].passage!.audio_url = ''
        listeningSection.parts[0].question_groups[0].questions[0].question_text =
            ''
        listeningSection.parts[0].question_groups[0].questions[0].correct_answer =
            ''

        const issues = collectTestValidationIssues(
            validBasicInfo,
            [listeningSection],
            'publish'
        )

        expect(issues.length).toBeGreaterThanOrEqual(3)
        expect(issues.some((i) => i.targetId === 'section-0-part-0')).toBe(true)
        expect(
            issues.some((i) => i.targetId === 'section-0-part-0-group-0')
        ).toBe(true)
    })
})
