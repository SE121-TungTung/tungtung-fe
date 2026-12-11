import type { AIStudyQuizQuestion, Flashcard } from '@/types/flashcard'

const FALLBACK_EN_DISTRACTORS = [
    'analyze',
    'sustainable',
    'collaborate',
    'perspective',
    'efficient',
    'significant',
    'allocate',
    'emerge',
]

const FALLBACK_VI_DISTRACTORS = [
    'phân tích chi tiết vấn đề',
    'có tính bền vững lâu dài',
    'phối hợp làm việc hiệu quả',
    'mang lại góc nhìn mới mẻ',
]

export function shuffleArray<T>(items: T[]): T[] {
    const arr = [...items]
    for (let i = arr.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1))
        ;[arr[i], arr[j]] = [arr[j], arr[i]]
    }
    return arr
}

export function buildLocalQuizQuestions(
    cards: Flashcard[],
    questionCount: number
): AIStudyQuizQuestion[] {
    if (cards.length === 0) return []
    const shuffled = shuffleArray(cards)
    const count = Math.min(questionCount, Math.max(shuffled.length, 3), 15)
    const allWords = cards.map((c) => c.word.trim()).filter(Boolean)
    const allMeanings = cards
        .map((c) => (c.definitionVi || c.definitionEn || '').trim())
        .filter(Boolean)

    const result: AIStudyQuizQuestion[] = []
    for (let i = 0; i < count; i++) {
        const card = shuffled[i % shuffled.length]
        const word = card.word.trim()
        const meaning = (card.definitionVi || card.definitionEn || word).trim()
        const ex = card.exampleSentence?.trim() || ''
        const escapedWord = word.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
        const wordRegex = new RegExp(`\\b${escapedWord}\\b`, 'i')

        let questionType: AIStudyQuizQuestion['question_type'] =
            'definition_match'
        let prompt = `Từ nào mang ý nghĩa: "${meaning}"?`
        let correctVal = word
        let distractorPool = [
            ...allWords.filter((w) => w.toLowerCase() !== word.toLowerCase()),
            ...FALLBACK_EN_DISTRACTORS,
        ]

        if (ex && wordRegex.test(ex) && i % 2 === 0) {
            questionType = 'cloze_sentence'
            const masked = ex.replace(wordRegex, '_____')
            prompt = `Điền từ thích hợp vào chỗ trống:\n"${masked}"`
        } else if (i % 2 === 1 && allMeanings.length >= 2) {
            questionType = 'contextual_mcq'
            prompt = `Chọn nghĩa đúng nhất cho từ "${word}":`
            correctVal = meaning
            distractorPool = [
                ...allMeanings.filter(
                    (m) => m.toLowerCase() !== meaning.toLowerCase()
                ),
                ...FALLBACK_VI_DISTRACTORS,
            ]
        }

        const distractors: string[] = []
        for (const cand of shuffleArray(distractorPool)) {
            if (
                cand.toLowerCase() !== correctVal.toLowerCase() &&
                !distractors.includes(cand)
            ) {
                distractors.push(cand)
            }
            if (distractors.length === 3) break
        }

        const options = shuffleArray([...distractors, correctVal])
        const correctIndex = options.indexOf(correctVal)

        result.push({
            id: `local-${i + 1}-${card.id}`,
            card_id: card.id,
            word,
            question_type: questionType,
            prompt,
            options,
            correct_index: correctIndex,
            explanation_vi: `"${word}" có nghĩa là: ${meaning}.`,
            memory_tip: card.ipa
                ? `Phiên âm: /${card.ipa.replace(/^\/|\/$/g, '')}/`
                : null,
        })
    }

    return result
}
