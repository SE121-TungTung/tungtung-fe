import {
    QuestionType,
    SkillArea,
    type QuestionCreatePayload,
    type TestSectionCreatePayload,
    type TestSectionPartCreatePayload,
} from '@/types/test.types'
import type {
    SectionBundleDetailResponse,
    SpeakingCueCardBankItem,
    SpeakingTopicBankItem,
    WritingBankItem,
} from '@/types/contentBank.types'

function normalizeQuestionType(
    raw: string,
    fallback: QuestionType
): QuestionType {
    const match = Object.values(QuestionType).find((v) => v === raw)
    return (match as QuestionType) ?? fallback
}

function normalizeSkillArea(raw: string, fallback: SkillArea): SkillArea {
    const match = Object.values(SkillArea).find((v) => v === raw)
    return (match as SkillArea) ?? fallback
}

export function mapSpeakingTopicToPart(
    topic: SpeakingTopicBankItem,
    existingPartCount: number
): TestSectionPartCreatePayload {
    const questions: QuestionCreatePayload[] = topic.questions.map((q) => ({
        id: q.id,
        reuse_bank_question: true,
        title: q.title || `Speaking Part 1 - ${topic.topic}`,
        question_text: q.question_text,
        question_type: QuestionType.SPEAKING_PART_1,
        difficulty_level: q.difficulty_level ?? undefined,
        skill_area: SkillArea.SPEAKING,
        points: 9,
    }))

    return {
        name: `Part 1: ${topic.topic}`,
        order_number: existingPartCount + 1,
        instructions: `Answer the following questions about ${topic.topic}.`,
        question_groups: [
            {
                name: `Topic: ${topic.topic}`,
                order_number: 1,
                question_type: QuestionType.SPEAKING_PART_1,
                instructions: 'Speak clearly and naturally for each question.',
                questions,
            },
        ],
    }
}

export function mapSpeakingCueCardToParts(
    card: SpeakingCueCardBankItem,
    includePart3: boolean,
    existingPartCount: number
): TestSectionPartCreatePayload[] {
    const parts: TestSectionPartCreatePayload[] = [
        {
            name: `Part 2: ${card.cue_card_title || card.title}`,
            order_number: existingPartCount + 1,
            instructions:
                'You have 1 minute to prepare and 1–2 minutes to speak.',
            question_groups: [
                {
                    name: card.cue_card_title || card.title,
                    order_number: 1,
                    question_type: QuestionType.SPEAKING_PART_2,
                    instructions: 'Long Turn (Cue Card)',
                    questions: [
                        {
                            id: card.id,
                            reuse_bank_question: true,
                            title: card.cue_card_title || card.title,
                            question_text: card.question_text,
                            question_type: QuestionType.SPEAKING_PART_2,
                            difficulty_level:
                                card.difficulty_level ?? undefined,
                            skill_area: SkillArea.SPEAKING,
                            points: 9,
                        },
                    ],
                },
            ],
        },
    ]

    if (includePart3 && card.part3_questions.length > 0) {
        parts.push({
            name: `Part 3: Discussion (${card.cue_card_title || card.title})`,
            order_number: existingPartCount + 2,
            instructions: 'Discuss the following follow-up questions in depth.',
            question_groups: [
                {
                    name: `Part 3 - ${card.cue_card_title || card.title}`,
                    order_number: 1,
                    question_type: QuestionType.SPEAKING_PART_3,
                    instructions: 'Two-way discussion',
                    questions: card.part3_questions.map((pq) => ({
                        id: pq.id,
                        reuse_bank_question: true,
                        title: pq.title,
                        question_text: pq.question_text,
                        question_type: QuestionType.SPEAKING_PART_3,
                        difficulty_level: pq.difficulty_level ?? undefined,
                        skill_area: SkillArea.SPEAKING,
                        points: 9,
                    })),
                },
            ],
        })
    }

    return parts
}

export function mapWritingItemToPart(
    item: WritingBankItem,
    existingPartCount: number
): TestSectionPartCreatePayload {
    const qType = normalizeQuestionType(
        item.question_type,
        QuestionType.WRITING_TASK_2
    )
    const isTask1 = qType === QuestionType.WRITING_TASK_1

    return {
        name: isTask1 ? `Task 1: ${item.title}` : `Task 2: ${item.title}`,
        order_number: existingPartCount + 1,
        image_url: isTask1 ? item.image_url : null,
        instructions: isTask1
            ? 'You should spend about 20 minutes on this task. Write at least 150 words.'
            : 'You should spend about 40 minutes on this task. Write at least 250 words.',
        question_groups: [
            {
                name: item.title,
                order_number: 1,
                question_type: qType,
                instructions: item.question_text,
                image_url: isTask1 ? item.image_url : null,
                questions: [
                    {
                        id: item.id,
                        reuse_bank_question: true,
                        title: item.title,
                        question_text: item.question_text,
                        question_type: qType,
                        difficulty_level: item.difficulty_level ?? undefined,
                        skill_area: SkillArea.WRITING,
                        image_url: isTask1 ? item.image_url : null,
                        points: 9,
                    },
                ],
            },
        ],
    }
}

export function mapSectionBundleToPart(
    detail: SectionBundleDetailResponse,
    existingPartCount: number
): TestSectionPartCreatePayload {
    const skill = normalizeSkillArea(detail.skill, SkillArea.READING)
    const isListening = skill === SkillArea.LISTENING

    return {
        name: detail.title,
        order_number: existingPartCount + 1,
        passage_id: detail.passage_id,
        passage: {
            title: detail.title,
            content_type: isListening ? 'listening_audio' : 'reading_passage',
            text_content: detail.text_content ?? undefined,
            audio_url: detail.audio_url ?? undefined,
            image_url: detail.image_url ?? undefined,
            topic: detail.topic ?? undefined,
            difficulty_level: detail.difficulty_level ?? undefined,
            word_count: detail.word_count ?? undefined,
            duration_seconds: detail.duration_seconds ?? undefined,
        },
        audio_url: detail.audio_url ?? null,
        image_url: detail.image_url ?? null,
        min_questions: detail.question_count,
        max_questions: detail.question_count,
        question_groups: detail.question_groups.map((grp, gIdx) => {
            const gType = normalizeQuestionType(
                grp.question_type,
                QuestionType.MULTIPLE_CHOICE
            )
            return {
                name: grp.name,
                order_number: gIdx + 1,
                question_type: gType,
                instructions: grp.instructions ?? undefined,
                image_url: grp.image_url ?? undefined,
                questions: grp.questions.map((q) => ({
                    id: q.id,
                    reuse_bank_question: true,
                    title: q.title,
                    question_text: q.question_text,
                    question_type: normalizeQuestionType(
                        q.question_type,
                        gType
                    ),
                    difficulty_level: q.difficulty_level ?? undefined,
                    skill_area: normalizeSkillArea(q.skill_area, skill),
                    options: q.options ?? null,
                    correct_answer: q.correct_answer ?? undefined,
                    explanation: q.explanation ?? undefined,
                    image_url: q.image_url ?? undefined,
                    audio_url: q.audio_url ?? undefined,
                    points: q.points || 1,
                    extra_metadata: q.extra_metadata ?? undefined,
                })),
            }
        }),
    }
}

function isSectionCompletelyEmpty(section: TestSectionCreatePayload): boolean {
    return section.parts.every((p) =>
        p.question_groups.every((g) =>
            g.questions.every(
                (q) => !q.question_text?.trim() && !q.reuse_bank_question
            )
        )
    )
}

export function mergeBankPartsIntoSections(
    sections: TestSectionCreatePayload[],
    skill: SkillArea,
    newParts: TestSectionPartCreatePayload[]
): TestSectionCreatePayload[] {
    if (newParts.length === 0) return sections

    const skillLabel =
        skill === SkillArea.SPEAKING
            ? 'Speaking Section'
            : skill === SkillArea.WRITING
              ? 'Writing Section'
              : skill === SkillArea.LISTENING
                ? 'Listening Section'
                : 'Reading Section'

    const matchingIdx = sections.findIndex((s) => s.skill_area === skill)
    if (matchingIdx !== -1) {
        return sections.map((sec, idx) => {
            if (idx !== matchingIdx) return sec
            const baseParts = isSectionCompletelyEmpty(sec) ? [] : sec.parts
            const merged = [...baseParts, ...newParts].map((p, pIdx) => ({
                ...p,
                order_number: pIdx + 1,
            }))
            return { ...sec, parts: merged }
        })
    }

    const cleanedBase =
        sections.length === 1 && isSectionCompletelyEmpty(sections[0])
            ? []
            : sections

    const nextSection: TestSectionCreatePayload = {
        name: skillLabel,
        order_number: cleanedBase.length + 1,
        skill_area: skill,
        parts: newParts.map((p, idx) => ({ ...p, order_number: idx + 1 })),
    }

    return [...cleanedBase, nextSection].map((sec, idx) => ({
        ...sec,
        order_number: idx + 1,
    }))
}
