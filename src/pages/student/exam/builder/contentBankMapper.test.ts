import { describe, expect, it } from 'vitest'
import { DifficultyLevel, QuestionType, SkillArea } from '@/types/test.types'
import {
    mapSectionBundleToPart,
    mapSpeakingCueCardToParts,
    mapSpeakingTopicToPart,
    mapWritingItemToPart,
    mergeBankPartsIntoSections,
} from './contentBankMapper'

describe('contentBankMapper', () => {
    it('maps Speaking Part 1 topic with reuse_bank_question=true', () => {
        const part = mapSpeakingTopicToPart(
            {
                topic: 'Hobbies',
                question_count: 2,
                sources: ['Forecast Q3'],
                sample_questions: ['What do you do?', 'Why?'],
                questions: [
                    {
                        id: 'q1',
                        title: 'Hobbies Q1',
                        question_text: 'What do you do in your free time?',
                        difficulty_level: DifficultyLevel.EASY,
                        tags: null,
                        usage_count: 0,
                    },
                    {
                        id: 'q2',
                        title: 'Hobbies Q2',
                        question_text: 'Do you prefer indoor hobbies?',
                        difficulty_level: DifficultyLevel.MEDIUM,
                        tags: null,
                        usage_count: 1,
                    },
                ],
            },
            0
        )

        expect(part.name).toBe('Part 1: Hobbies')
        expect(part.question_groups[0].questions).toHaveLength(2)
        expect(part.question_groups[0].questions[0].reuse_bank_question).toBe(
            true
        )
        expect(part.question_groups[0].questions[0].id).toBe('q1')
        expect(part.question_groups[0].questions[0].points).toBe(9)
    })

    it('bundles Speaking Part 2 Cue Card and linked Part 3 when includePart3=true', () => {
        const card = {
            id: 'cue-1',
            title: 'Describe a book',
            category: 'object',
            cue_card_title: 'Describe a book you enjoyed',
            question_text: '**Describe a book**\n- Who wrote it',
            difficulty_level: DifficultyLevel.MEDIUM,
            source: 'Forecast Q3',
            usage_count: 2,
            part3_count: 1,
            part3_questions: [
                {
                    id: 'p3-1',
                    title: 'Reading habits',
                    question_text: 'Do young people read less today?',
                    difficulty_level: DifficultyLevel.HARD,
                    tags: null,
                    usage_count: 0,
                },
            ],
        }

        const withP3 = mapSpeakingCueCardToParts(card, true, 0)
        expect(withP3).toHaveLength(2)
        expect(withP3[0].question_groups[0].questions[0].question_type).toBe(
            QuestionType.SPEAKING_PART_2
        )
        expect(
            withP3[0].question_groups[0].questions[0].reuse_bank_question
        ).toBe(true)
        expect(withP3[1].question_groups[0].questions[0].question_type).toBe(
            QuestionType.SPEAKING_PART_3
        )
        expect(withP3[1].question_groups[0].questions[0].id).toBe('p3-1')

        const onlyP2 = mapSpeakingCueCardToParts(card, false, 0)
        expect(onlyP2).toHaveLength(1)
    })

    it('maps Writing Task 1 with chart image and reuse flag', () => {
        const part = mapWritingItemToPart(
            {
                id: 'w-1',
                title: 'Bar chart energy',
                question_text: 'The chart shows energy production.',
                question_type: QuestionType.WRITING_TASK_1,
                difficulty_level: DifficultyLevel.HARD,
                image_url: 'https://cdn.example.com/chart.png',
                topic: 'energy',
                chart_type: 'bar_chart',
                essay_type: null,
                source: 'Forecast Q2',
                has_sample_essay: true,
                usage_count: 0,
                tags: null,
            },
            0
        )

        expect(part.image_url).toBe('https://cdn.example.com/chart.png')
        expect(part.question_groups[0].questions[0].reuse_bank_question).toBe(
            true
        )
        expect(part.question_groups[0].questions[0].question_type).toBe(
            QuestionType.WRITING_TASK_1
        )
    })

    it('maps Reading section bundle preserving passage_id and questions', () => {
        const part = mapSectionBundleToPart(
            {
                passage_id: 'pas-1',
                title: 'Urban Forests',
                skill: SkillArea.READING,
                part_number: 1,
                source: 'Cam 18',
                source_test_id: null,
                source_test_title: null,
                topic: 'environment',
                question_types: [QuestionType.TRUE_FALSE_NOT_GIVEN],
                question_count: 1,
                difficulty_level: DifficultyLevel.MEDIUM,
                target_band_min: 5.5,
                target_band_max: 6.5,
                word_count: 850,
                duration_seconds: null,
                audio_url: null,
                user_attempted: false,
                usage_count: 3,
                text_content: 'Trees cool cities.',
                image_url: null,
                question_groups: [
                    {
                        order_number: 1,
                        name: 'Questions 1',
                        question_type: QuestionType.TRUE_FALSE_NOT_GIVEN,
                        instructions: 'Write TRUE/FALSE/NOT GIVEN',
                        image_url: null,
                        questions: [
                            {
                                id: 'rq-1',
                                title: 'Q1',
                                question_text: 'Trees raise heat.',
                                question_type:
                                    QuestionType.TRUE_FALSE_NOT_GIVEN,
                                skill_area: SkillArea.READING,
                                difficulty_level: DifficultyLevel.EASY,
                                options: null,
                                correct_answer: 'FALSE',
                                explanation: null,
                                image_url: null,
                                audio_url: null,
                                points: 1,
                                tags: null,
                                extra_metadata: null,
                                order_number: 1,
                            },
                        ],
                    },
                ],
            },
            0
        )

        expect(part.passage_id).toBe('pas-1')
        expect(part.passage?.text_content).toBe('Trees cool cities.')
        expect(part.question_groups[0].questions[0].reuse_bank_question).toBe(
            true
        )
        expect(part.question_groups[0].questions[0].correct_answer).toBe(
            'FALSE'
        )
    })

    it('replaces empty default section when merging bank parts of a different skill', () => {
        const emptyDefault = [
            {
                name: 'Section 1',
                order_number: 1,
                skill_area: SkillArea.READING,
                parts: [
                    {
                        name: 'Part 1',
                        order_number: 1,
                        question_groups: [
                            {
                                name: 'Group 1',
                                order_number: 1,
                                question_type: QuestionType.MULTIPLE_CHOICE,
                                questions: [
                                    {
                                        title: '',
                                        question_text: '',
                                        question_type:
                                            QuestionType.MULTIPLE_CHOICE,
                                        skill_area: SkillArea.READING,
                                    },
                                ],
                            },
                        ],
                    },
                ],
            },
        ]

        const merged = mergeBankPartsIntoSections(
            emptyDefault,
            SkillArea.SPEAKING,
            [
                {
                    name: 'Part 1: Travel',
                    order_number: 1,
                    question_groups: [],
                },
            ]
        )

        expect(merged).toHaveLength(1)
        expect(merged[0].skill_area).toBe(SkillArea.SPEAKING)
        expect(merged[0].parts[0].name).toBe('Part 1: Travel')
    })
})
