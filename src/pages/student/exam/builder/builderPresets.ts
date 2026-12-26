import {
    DifficultyLevel,
    QuestionType,
    SkillArea,
    TestType,
} from '@/types/test.types'
import { getQuestionTypeLabel } from './types'

export interface SelectOptionItem<T extends string = string> {
    value: T
    label: string
}

export const TEST_TYPE_OPTIONS: SelectOptionItem<TestType>[] = [
    { value: TestType.IELTS_FULL, label: 'IELTS Full Test' },
    {
        value: TestType.PRACTICE,
        label: 'Luyện tập (Tự do tua & chỉnh tốc độ audio)',
    },
    { value: TestType.QUIZ, label: 'Kiểm tra nhanh (Quiz)' },
    { value: TestType.MIDTERM, label: 'Kiểm tra giữa kỳ (Midterm)' },
    { value: TestType.FINAL, label: 'Thi cuối kỳ (Final)' },
    { value: TestType.PLACEMENT, label: 'Kiểm tra đầu vào (Placement)' },
    { value: TestType.HOMEWORK, label: 'Bài tập về nhà (Homework)' },
    { value: TestType.ASSESSMENT, label: 'Đánh giá năng lực (Assessment)' },
]

export interface BasicInfoPlaceholders {
    title: string
    description: string
    instructions: string
}

const BASIC_INFO_PLACEHOLDERS: Record<TestType, BasicInfoPlaceholders> = {
    [TestType.IELTS_FULL]: {
        title: 'VD: IELTS Academic Full Test 01',
        description: 'Đề thi thử IELTS đủ kỹ năng theo cấu trúc chuẩn...',
        instructions:
            'Thí sinh hoàn thành lần lượt các phần thi theo thời gian quy định. Không quay lại phần Listening sau khi hết giờ.',
    },
    [TestType.QUIZ]: {
        title: 'VD: Quiz Tuần 3 - Grammar & Vocabulary',
        description: 'Kiểm tra nhanh kiến thức trọng tâm trong 15 phút...',
        instructions:
            'Chọn đáp án đúng nhất cho từng câu hỏi. Không sử dụng tài liệu trong khi làm bài.',
    },
    [TestType.HOMEWORK]: {
        title: 'VD: Bài tập về nhà Unit 4 - Reading',
        description: 'Bài tập củng cố sau buổi học...',
        instructions:
            'Hoàn thành trước hạn đóng đề. Có thể xem giải thích chi tiết sau khi nộp bài.',
    },
    [TestType.MIDTERM]: {
        title: 'VD: Đề thi Giữa kỳ - Lớp IELTS 6.0',
        description: 'Đánh giá kiến thức nửa đầu khóa học...',
        instructions:
            'Kiểm tra kỹ thời gian và đường truyền trước khi bắt đầu. Chỉ được nộp bài theo số lần quy định.',
    },
    [TestType.FINAL]: {
        title: 'VD: Đề thi Cuối kỳ - Lớp IELTS 6.0',
        description: 'Đánh giá tổng kết toàn bộ nội dung khóa học...',
        instructions:
            'Đọc kỹ yêu cầu từng phần thi. Bài làm sẽ tự động nộp khi hết thời gian.',
    },
    [TestType.PLACEMENT]: {
        title: 'VD: Bài kiểm tra xếp lớp đầu vào (Placement Test)',
        description: 'Xác định trình độ hiện tại để xếp lớp phù hợp...',
        instructions:
            'Làm bài trung thực, không tra từ điển để hệ thống xếp lớp chính xác trình độ của bạn.',
    },
    [TestType.ASSESSMENT]: {
        title: 'VD: Đánh giá năng lực định kỳ tháng 12',
        description:
            'Theo dõi tiến độ học tập và điểm mạnh/yếu từng kỹ năng...',
        instructions:
            'Hoàn thành đầy đủ các câu hỏi để nhận báo cáo phân tích chi tiết theo từng kỹ năng.',
    },
    [TestType.PRACTICE]: {
        title: 'VD: Luyện tập Reading - Passage 1 & 2',
        description: 'Bài luyện tập tự chọn giúp cải thiện kỹ năng mục tiêu...',
        instructions:
            'Nhập hướng dẫn chung hiển thị trước khi học viên bắt đầu luyện tập...',
    },
}

export function getBasicInfoPlaceholders(
    testType: TestType | null
): BasicInfoPlaceholders {
    if (!testType) {
        return BASIC_INFO_PLACEHOLDERS[TestType.PRACTICE]
    }
    return (
        BASIC_INFO_PLACEHOLDERS[testType] ??
        BASIC_INFO_PLACEHOLDERS[TestType.PRACTICE]
    )
}

export const SKILL_AREA_LABELS: Record<SkillArea, string> = {
    [SkillArea.READING]: 'Reading (Đọc hiểu)',
    [SkillArea.LISTENING]: 'Listening (Nghe hiểu)',
    [SkillArea.WRITING]: 'Writing (Viết)',
    [SkillArea.SPEAKING]: 'Speaking (Nói)',
    [SkillArea.GRAMMAR]: 'Grammar (Ngữ pháp)',
    [SkillArea.VOCABULARY]: 'Vocabulary (Từ vựng)',
    [SkillArea.PRONUNCIATION]: 'Pronunciation (Phát âm)',
}

const IELTS_SKILLS: SkillArea[] = [
    SkillArea.READING,
    SkillArea.LISTENING,
    SkillArea.WRITING,
    SkillArea.SPEAKING,
]

const ALL_SKILLS: SkillArea[] = [
    SkillArea.READING,
    SkillArea.LISTENING,
    SkillArea.WRITING,
    SkillArea.SPEAKING,
    SkillArea.GRAMMAR,
    SkillArea.VOCABULARY,
    SkillArea.PRONUNCIATION,
]

export function getSkillOptionsForTestType(
    testType: TestType | null,
    currentSkill?: SkillArea
): SelectOptionItem<SkillArea>[] {
    const allowed = testType === TestType.IELTS_FULL ? IELTS_SKILLS : ALL_SKILLS
    const options: SelectOptionItem<SkillArea>[] = allowed.map((skill) => ({
        value: skill,
        label: SKILL_AREA_LABELS[skill],
    }))

    if (currentSkill && !allowed.includes(currentSkill)) {
        options.push({
            value: currentSkill,
            label: `${SKILL_AREA_LABELS[currentSkill] ?? currentSkill} (ngoài cấu trúc đề)`,
        })
    }

    return options
}

export interface SectionCopy {
    namePlaceholder: string
    instructionsPlaceholder: string
}

const SECTION_COPY: Record<SkillArea, SectionCopy> = {
    [SkillArea.READING]: {
        namePlaceholder: 'VD: Reading Section',
        instructionsPlaceholder:
            'VD: Read the passages carefully and answer questions 1–40 within 60 minutes.',
    },
    [SkillArea.LISTENING]: {
        namePlaceholder: 'VD: Listening Section',
        instructionsPlaceholder:
            'VD: You will hear four recordings. Answer the questions as you listen.',
    },
    [SkillArea.WRITING]: {
        namePlaceholder: 'VD: Writing Section',
        instructionsPlaceholder:
            'VD: Complete both Writing Task 1 and Task 2 within 60 minutes.',
    },
    [SkillArea.SPEAKING]: {
        namePlaceholder: 'VD: Speaking Section',
        instructionsPlaceholder:
            'VD: Record clear spoken responses for each part of the test.',
    },
    [SkillArea.GRAMMAR]: {
        namePlaceholder: 'VD: Phần Ngữ pháp (Grammar)',
        instructionsPlaceholder:
            'VD: Chọn hoặc điền cấu trúc ngữ pháp chính xác nhất cho từng câu.',
    },
    [SkillArea.VOCABULARY]: {
        namePlaceholder: 'VD: Phần Từ vựng (Vocabulary)',
        instructionsPlaceholder:
            'VD: Chọn từ/cụm từ phù hợp nhất với ngữ cảnh của câu.',
    },
    [SkillArea.PRONUNCIATION]: {
        namePlaceholder: 'VD: Phần Phát âm (Pronunciation)',
        instructionsPlaceholder:
            'VD: Chọn từ có phần phát âm hoặc trọng âm khác với các từ còn lại.',
    },
}

export function getSectionCopy(
    skillArea: SkillArea,
    testType: TestType | null
): SectionCopy {
    const base = SECTION_COPY[skillArea] ?? SECTION_COPY[SkillArea.READING]
    if (testType === TestType.QUIZ && skillArea === SkillArea.GRAMMAR) {
        return {
            namePlaceholder: 'VD: Grammar Quiz',
            instructionsPlaceholder:
                'VD: Hoàn thành nhanh các câu hỏi ngữ pháp trọng tâm bên dưới.',
        }
    }
    return base
}

export const DIFFICULTY_LEVEL_OPTIONS: SelectOptionItem<DifficultyLevel>[] = [
    { value: DifficultyLevel.VERY_EASY, label: 'Rất dễ' },
    { value: DifficultyLevel.EASY, label: 'Dễ' },
    { value: DifficultyLevel.MEDIUM, label: 'Trung bình' },
    { value: DifficultyLevel.HARD, label: 'Khó' },
    { value: DifficultyLevel.VERY_HARD, label: 'Rất khó' },
]

export interface PartCopy {
    namePlaceholder: string
    titleLabel: string
    titlePlaceholder: string
    topicPlaceholder: string
    contentLabel: string
    contentPlaceholder: string
    instructionsPlaceholder: string
    imageUploadLabel: string
}

const PART_COPY: Record<SkillArea, PartCopy> = {
    [SkillArea.READING]: {
        namePlaceholder: 'VD: Passage 1',
        titleLabel: 'Tiêu đề bài đọc',
        titlePlaceholder: 'VD: The History of Coffee',
        topicPlaceholder: 'VD: Lịch sử, Môi trường, Khoa học',
        contentLabel: 'Đoạn văn đọc (Reading Passage)',
        contentPlaceholder: 'Nhập nội dung bài đọc...',
        instructionsPlaceholder:
            'VD: Đọc kỹ đoạn văn và trả lời các câu hỏi bên dưới...',
        imageUploadLabel: 'Tải ảnh minh họa (Biểu đồ / Sơ đồ bài đọc)',
    },
    [SkillArea.LISTENING]: {
        namePlaceholder: 'VD: Part 1 - Everyday Conversation',
        titleLabel: 'Tiêu đề đoạn nghe',
        titlePlaceholder: 'VD: Hotel Reservation Call',
        topicPlaceholder: 'VD: Đời sống, Giáo dục, Du lịch',
        contentLabel: 'Bản chép lời (Audio Script)',
        contentPlaceholder:
            'Nhập nội dung audio script (tùy chọn cho giáo viên)...',
        instructionsPlaceholder:
            'VD: Nghe đoạn hội thoại một lần và điền đáp án...',
        imageUploadLabel: '',
    },
    [SkillArea.WRITING]: {
        namePlaceholder: 'VD: Writing Task 1',
        titleLabel: 'Tiêu đề đề viết',
        titlePlaceholder: 'VD: Line Graph - Internet Usage 2000–2020',
        topicPlaceholder: 'VD: Biểu đồ, Giáo dục, Xã hội',
        contentLabel: 'Đề bài viết (Writing Prompt)',
        contentPlaceholder: 'Nhập yêu cầu đề bài viết chi tiết...',
        instructionsPlaceholder:
            'VD: Dành khoảng 20 phút và viết tối thiểu 150 từ...',
        imageUploadLabel: 'Tải ảnh biểu đồ / bảng số liệu (Task 1)',
    },
    [SkillArea.SPEAKING]: {
        namePlaceholder: 'VD: Part 2 - Cue Card',
        titleLabel: 'Chủ đề nói',
        titlePlaceholder: 'VD: Describe a memorable journey',
        topicPlaceholder: 'VD: Du lịch, Công việc, Sở thích',
        contentLabel: 'Nội dung gợi ý nói (Cue Card / Topic)',
        contentPlaceholder: 'Nhập chủ đề hoặc gợi ý ý chính cho phần nói...',
        instructionsPlaceholder:
            'VD: Chuẩn bị trong 1 phút và nói trong 1–2 phút...',
        imageUploadLabel: 'Tải ảnh gợi ý (nếu có)',
    },
    [SkillArea.GRAMMAR]: {
        namePlaceholder: 'VD: Phần 1 - Thì hiện tại hoàn thành',
        titleLabel: 'Tiêu đề phần kiến thức',
        titlePlaceholder: 'VD: Present Perfect vs. Past Simple',
        topicPlaceholder: 'VD: Thì động từ, Câu điều kiện, Mệnh đề quan hệ',
        contentLabel: 'Ngữ cảnh / Đoạn văn minh họa',
        contentPlaceholder:
            'Nhập đoạn văn ngữ cảnh hoặc tóm tắt trọng tâm ngữ pháp...',
        instructionsPlaceholder:
            'VD: Đọc kỹ câu và chọn dạng đúng của động từ...',
        imageUploadLabel: 'Tải ảnh minh họa ngữ pháp (nếu có)',
    },
    [SkillArea.VOCABULARY]: {
        namePlaceholder: 'VD: Phần 1 - Từ vựng chủ đề Education',
        titleLabel: 'Tiêu đề phần từ vựng',
        titlePlaceholder: 'VD: Academic Collocations',
        topicPlaceholder: 'VD: Giáo dục, Môi trường, Kinh tế',
        contentLabel: 'Ngữ cảnh / Đoạn văn minh họa',
        contentPlaceholder:
            'Nhập đoạn văn ngữ cảnh chứa nhóm từ vựng cần kiểm tra...',
        instructionsPlaceholder:
            'VD: Chọn từ hoặc cụm từ phù hợp nhất điền vào chỗ trống...',
        imageUploadLabel: 'Tải ảnh minh họa từ vựng (nếu có)',
    },
    [SkillArea.PRONUNCIATION]: {
        namePlaceholder: 'VD: Phần 1 - Trọng âm và nguyên âm',
        titleLabel: 'Tiêu đề phần phát âm',
        titlePlaceholder: 'VD: Word Stress & Vowel Sounds',
        topicPlaceholder: 'VD: Nguyên âm, Phụ âm, Trọng âm, Ngữ điệu',
        contentLabel: 'Ngữ cảnh / Hướng dẫn phát âm',
        contentPlaceholder:
            'Nhập hướng dẫn phát âm, ký hiệu phiên âm IPA hoặc đoạn đọc mẫu...',
        instructionsPlaceholder:
            'VD: Chọn từ có phần gạch chân phát âm khác các từ còn lại...',
        imageUploadLabel: 'Tải ảnh bảng phiên âm / minh họa (nếu có)',
    },
}

export function getPartCopy(skillArea: SkillArea): PartCopy {
    return PART_COPY[skillArea] ?? PART_COPY[SkillArea.READING]
}

export const QUESTION_TYPES_BY_SKILL: Record<SkillArea, QuestionType[]> = {
    [SkillArea.READING]: [
        QuestionType.MULTIPLE_CHOICE,
        QuestionType.TRUE_FALSE_NOT_GIVEN,
        QuestionType.YES_NO_NOT_GIVEN,
        QuestionType.MATCHING_HEADINGS,
        QuestionType.MATCHING_INFORMATION,
        QuestionType.MATCHING_FEATURES,
        QuestionType.SENTENCE_COMPLETION,
        QuestionType.SUMMARY_COMPLETION,
        QuestionType.NOTE_COMPLETION,
        QuestionType.SHORT_ANSWER,
        QuestionType.DIAGRAM_LABELING,
    ],
    [SkillArea.LISTENING]: [
        QuestionType.MULTIPLE_CHOICE,
        QuestionType.NOTE_COMPLETION,
        QuestionType.SUMMARY_COMPLETION,
        QuestionType.SENTENCE_COMPLETION,
        QuestionType.SHORT_ANSWER,
        QuestionType.MATCHING_INFORMATION,
        QuestionType.MATCHING_FEATURES,
        QuestionType.DIAGRAM_LABELING,
    ],
    [SkillArea.WRITING]: [
        QuestionType.WRITING_TASK_1,
        QuestionType.WRITING_TASK_2,
    ],
    [SkillArea.SPEAKING]: [
        QuestionType.SPEAKING_PART_1,
        QuestionType.SPEAKING_PART_2,
        QuestionType.SPEAKING_PART_3,
    ],
    [SkillArea.GRAMMAR]: [
        QuestionType.MULTIPLE_CHOICE,
        QuestionType.SENTENCE_COMPLETION,
        QuestionType.SHORT_ANSWER,
        QuestionType.MATCHING_FEATURES,
        QuestionType.SUMMARY_COMPLETION,
        QuestionType.NOTE_COMPLETION,
    ],
    [SkillArea.VOCABULARY]: [
        QuestionType.MULTIPLE_CHOICE,
        QuestionType.SENTENCE_COMPLETION,
        QuestionType.SHORT_ANSWER,
        QuestionType.MATCHING_FEATURES,
        QuestionType.SUMMARY_COMPLETION,
        QuestionType.NOTE_COMPLETION,
    ],
    [SkillArea.PRONUNCIATION]: [
        QuestionType.MULTIPLE_CHOICE,
        QuestionType.SENTENCE_COMPLETION,
        QuestionType.SHORT_ANSWER,
        QuestionType.MATCHING_FEATURES,
        QuestionType.SUMMARY_COMPLETION,
        QuestionType.NOTE_COMPLETION,
    ],
}

export function getQuestionTypesForSkill(
    skillArea: SkillArea,
    currentType?: QuestionType
): SelectOptionItem<QuestionType>[] {
    const allowed =
        QUESTION_TYPES_BY_SKILL[skillArea] ??
        QUESTION_TYPES_BY_SKILL[SkillArea.READING]
    const options: SelectOptionItem<QuestionType>[] = allowed.map((type) => ({
        value: type,
        label: getQuestionTypeLabel(type),
    }))

    if (currentType && !allowed.includes(currentType)) {
        options.push({
            value: currentType,
            label: `${getQuestionTypeLabel(currentType)} (khác kỹ năng)`,
        })
    }

    return options
}

export function getDefaultQuestionTypeForSkill(
    skillArea: SkillArea,
    groupIndex = 0
): QuestionType {
    if (skillArea === SkillArea.WRITING) {
        return groupIndex === 1
            ? QuestionType.WRITING_TASK_2
            : QuestionType.WRITING_TASK_1
    }
    if (skillArea === SkillArea.SPEAKING) {
        if (groupIndex === 1) return QuestionType.SPEAKING_PART_2
        if (groupIndex >= 2) return QuestionType.SPEAKING_PART_3
        return QuestionType.SPEAKING_PART_1
    }
    return QuestionType.MULTIPLE_CHOICE
}

export function getDefaultGroupNameForSkill(
    skillArea: SkillArea,
    groupIndex: number
): string {
    if (skillArea === SkillArea.WRITING) {
        return `Writing Task ${groupIndex + 1}`
    }
    if (skillArea === SkillArea.SPEAKING) {
        return `Speaking Part ${Math.min(groupIndex + 1, 3)}`
    }
    return `Questions ${groupIndex * 5 + 1}-${(groupIndex + 1) * 5}`
}

export interface GroupCopy {
    namePlaceholder: string
    instructionsPlaceholder: string
    questionTextPlaceholder: string
}

const GROUP_COPY: Record<QuestionType, GroupCopy> = {
    [QuestionType.MULTIPLE_CHOICE]: {
        namePlaceholder: 'VD: Questions 1–5 (Multiple Choice)',
        instructionsPlaceholder: 'VD: Choose the correct letter, A, B, C or D.',
        questionTextPlaceholder:
            'VD: According to the passage, what is the main cause of...?',
    },
    [QuestionType.TRUE_FALSE_NOT_GIVEN]: {
        namePlaceholder: 'VD: Questions 1–6 (True / False / Not Given)',
        instructionsPlaceholder:
            'VD: Do the following statements agree with the information in the passage? Write TRUE, FALSE or NOT GIVEN.',
        questionTextPlaceholder:
            'VD: The project was originally funded by local universities.',
    },
    [QuestionType.YES_NO_NOT_GIVEN]: {
        namePlaceholder: 'VD: Questions 7–11 (Yes / No / Not Given)',
        instructionsPlaceholder:
            'VD: Do the following statements agree with the claims of the writer? Write YES, NO or NOT GIVEN.',
        questionTextPlaceholder:
            'VD: Modern urban planners underestimate the value of green spaces.',
    },
    [QuestionType.MATCHING_HEADINGS]: {
        namePlaceholder: 'VD: Questions 1–5 (Matching Headings)',
        instructionsPlaceholder:
            'VD: Choose the correct heading for each paragraph from the list of headings below.',
        questionTextPlaceholder: 'VD: Paragraph A',
    },
    [QuestionType.MATCHING_INFORMATION]: {
        namePlaceholder: 'VD: Questions 1–5 (Matching Information)',
        instructionsPlaceholder:
            'VD: Which paragraph contains the following information? Write the correct letter, A–G.',
        questionTextPlaceholder:
            'VD: A comparison between traditional and modern farming methods',
    },
    [QuestionType.MATCHING_FEATURES]: {
        namePlaceholder: 'VD: Questions 1–5 (Matching Features)',
        instructionsPlaceholder:
            'VD: Look at the following statements and the list of options below. Match each statement with the correct letter.',
        questionTextPlaceholder:
            'VD: Suggested that technology would reduce commuting time',
    },
    [QuestionType.SENTENCE_COMPLETION]: {
        namePlaceholder: 'VD: Questions 1–4 (Sentence Completion)',
        instructionsPlaceholder:
            'VD: Complete the sentences below. Choose NO MORE THAN TWO WORDS from the passage.',
        questionTextPlaceholder:
            'VD: Early researchers relied on _____ to collect temperature data.',
    },
    [QuestionType.SUMMARY_COMPLETION]: {
        namePlaceholder: 'VD: Questions 1–5 (Summary Completion)',
        instructionsPlaceholder:
            'VD: Complete the summary using NO MORE THAN TWO WORDS from the passage for each answer.',
        questionTextPlaceholder:
            'VD: Nội dung câu hỏi tương ứng với ô trống trong đoạn tóm tắt...',
    },
    [QuestionType.NOTE_COMPLETION]: {
        namePlaceholder: 'VD: Questions 1–10 (Note / Table Completion)',
        instructionsPlaceholder:
            'VD: Complete the notes below. Write ONE WORD AND/OR A NUMBER for each answer.',
        questionTextPlaceholder:
            'VD: Nội dung câu hỏi tương ứng với ô trống trong ghi chú/bảng...',
    },
    [QuestionType.SHORT_ANSWER]: {
        namePlaceholder: 'VD: Questions 1–4 (Short Answer)',
        instructionsPlaceholder:
            'VD: Answer the questions below. Choose NO MORE THAN THREE WORDS AND/OR A NUMBER.',
        questionTextPlaceholder:
            'VD: When did the first railway line open to the public?',
    },
    [QuestionType.DIAGRAM_LABELING]: {
        namePlaceholder: 'VD: Questions 1–5 (Diagram Labeling)',
        instructionsPlaceholder:
            'VD: Label the diagram below. Choose NO MORE THAN TWO WORDS from the passage for each answer.',
        questionTextPlaceholder: 'VD: Nhãn số 1 trên sơ đồ / bộ phận phía trên',
    },
    [QuestionType.WRITING_TASK_1]: {
        namePlaceholder: 'VD: Writing Task 1',
        instructionsPlaceholder:
            'VD: Summarise the information by selecting and reporting the main features. Write at least 150 words.',
        questionTextPlaceholder:
            'VD: The graph below shows the percentage of households with internet access from 2000 to 2020...',
    },
    [QuestionType.WRITING_TASK_2]: {
        namePlaceholder: 'VD: Writing Task 2',
        instructionsPlaceholder:
            'VD: Give reasons for your answer and include relevant examples. Write at least 250 words.',
        questionTextPlaceholder:
            'VD: Some people believe that university education should be free for everyone. To what extent do you agree or disagree?',
    },
    [QuestionType.SPEAKING_PART_1]: {
        namePlaceholder: 'VD: Speaking Part 1 (Interview)',
        instructionsPlaceholder:
            'VD: Answer the examiner’s questions naturally with 2–3 sentences per question.',
        questionTextPlaceholder:
            'VD: Do you prefer studying in the morning or at night? Why?',
    },
    [QuestionType.SPEAKING_PART_2]: {
        namePlaceholder: 'VD: Speaking Part 2 (Cue Card)',
        instructionsPlaceholder:
            'VD: You have 1 minute to prepare and 1–2 minutes to speak.',
        questionTextPlaceholder:
            'VD: Describe a skill you learned that has been useful in your daily life.',
    },
    [QuestionType.SPEAKING_PART_3]: {
        namePlaceholder: 'VD: Speaking Part 3 (Discussion)',
        instructionsPlaceholder:
            'VD: Discuss the following abstract questions in depth, supporting your opinions with examples.',
        questionTextPlaceholder:
            'VD: How do you think technology has changed the way people learn new skills?',
    },
}

export function getGroupCopy(questionType: QuestionType): GroupCopy {
    return GROUP_COPY[questionType] ?? GROUP_COPY[QuestionType.MULTIPLE_CHOICE]
}
