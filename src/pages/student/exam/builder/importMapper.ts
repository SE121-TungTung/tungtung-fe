import type { ImportedSectionDraft, ImportedTestDraft } from '@/lib/test'
import {
    DifficultyLevel,
    QuestionType,
    SkillArea,
    type QuestionGroupMetadata,
    type TestSectionCreatePayload,
} from '@/types/test.types'

const generateTempId = () =>
    `ai-${Date.now()}-${Math.random().toString(36).slice(2, 9)}`

const VALID_SKILLS = new Set<string>(Object.values(SkillArea))
const VALID_Q_TYPES = new Set<string>(Object.values(QuestionType))
const VALID_DIFFS = new Set<string>(Object.values(DifficultyLevel))

async function dataUrlToFile(dataUrl: string, fileName: string, mime: string) {
    const res = await fetch(dataUrl)
    const blob = await res.blob()
    return new File([blob], fileName, {
        type: mime || blob.type || 'image/png',
    })
}

export function mapImportedSections(
    imported: ImportedSectionDraft[]
): TestSectionCreatePayload[] {
    return imported.map((sec, sIdx) => {
        const skillArea = VALID_SKILLS.has(sec.skill_area)
            ? (sec.skill_area as SkillArea)
            : SkillArea.READING
        const contentType =
            skillArea === SkillArea.LISTENING
                ? 'listening_audio'
                : skillArea === SkillArea.SPEAKING
                  ? 'speaking_cue_card'
                  : 'reading_passage'

        return {
            id: generateTempId(),
            name: sec.name || `Section ${sIdx + 1}`,
            order_number: sIdx + 1,
            skill_area: skillArea,
            time_limit_minutes: sec.time_limit_minutes ?? undefined,
            instructions: sec.instructions || undefined,
            parts: (sec.parts ?? []).map((part, pIdx) => ({
                id: generateTempId(),
                name: part.name || `Part ${pIdx + 1}`,
                order_number: pIdx + 1,
                instructions: part.instructions || undefined,
                passage: part.passage
                    ? {
                          title: part.passage.title || `Part ${pIdx + 1}`,
                          content_type: contentType,
                          text_content: part.passage.content || '',
                      }
                    : {
                          title: `Part ${pIdx + 1}`,
                          content_type: contentType,
                          text_content: '',
                      },
                question_groups: (part.question_groups ?? []).map(
                    (grp, gIdx) => {
                        const groupType = VALID_Q_TYPES.has(grp.question_type)
                            ? (grp.question_type as QuestionType)
                            : QuestionType.MULTIPLE_CHOICE
                        const groupMeta = grp.group_metadata
                            ? ({
                                  ...grp.group_metadata,
                              } as QuestionGroupMetadata)
                            : undefined

                        return {
                            id: generateTempId(),
                            name: grp.name || `Group ${gIdx + 1}`,
                            order_number: gIdx + 1,
                            question_type: groupType,
                            instructions: grp.instructions || undefined,
                            ...(groupMeta ? { metadata: groupMeta } : {}),
                            questions: (grp.questions ?? []).map((q) => {
                                const qType = VALID_Q_TYPES.has(q.question_type)
                                    ? (q.question_type as QuestionType)
                                    : groupType
                                const diff =
                                    q.difficulty_level &&
                                    VALID_DIFFS.has(q.difficulty_level)
                                        ? (q.difficulty_level as DifficultyLevel)
                                        : DifficultyLevel.MEDIUM
                                return {
                                    id: generateTempId(),
                                    title: `Câu ${q.question_number}`,
                                    question_text: q.question_text,
                                    question_type: qType,
                                    skill_area: skillArea,
                                    difficulty_level: diff,
                                    options: q.options ?? undefined,
                                    correct_answer: q.correct_answer ?? '',
                                    explanation:
                                        q.metadata_json?.explanation ||
                                        undefined,
                                    points: q.points ?? 1,
                                    ...(q.ai_review_meta
                                        ? {
                                              extra_metadata: {
                                                  ai_review_meta: {
                                                      ...q.ai_review_meta,
                                                  },
                                              },
                                          }
                                        : {}),
                                }
                            }),
                        }
                    }
                ),
            })),
        }
    })
}

export async function applyImportedDraftImages(
    draft: ImportedTestDraft,
    mapped: TestSectionCreatePayload[],
    imageAssignments: Record<string, string>,
    getFileKey: (partId: string, type: 'audio' | 'image') => string
): Promise<Record<string, File>> {
    const newFiles: Record<string, File> = {}
    const extractedImages = draft.extracted_images ?? []

    for (const img of extractedImages) {
        const target = imageAssignments[img.id]
        if (!target) continue

        // Support both "group:s:p:g", "part:s:p", and legacy "s:p"
        let resolvedUrl: string | null = img.url ?? null
        let targetPartId = ''

        const isGroupTarget = target.startsWith('group:')
        if (isGroupTarget) {
            const [, sStr, pStr, gStr] = target.split(':')
            const sIdx = Number(sStr)
            const pIdx = Number(pStr)
            const gIdx = Number(gStr)
            const group = mapped[sIdx]?.parts[pIdx]?.question_groups[gIdx]
            if (!group) continue
            targetPartId = `${mapped[sIdx]?.parts[pIdx]?.id ?? 'grp'}_g${gIdx}`
            if (!resolvedUrl && img.data_url) {
                try {
                    const fileObj = await dataUrlToFile(
                        img.data_url,
                        img.name,
                        img.mime_type
                    )
                    const key = getFileKey(targetPartId, 'image')
                    newFiles[key] = fileObj
                    resolvedUrl = `file:${key}`
                } catch {
                    continue
                }
            }
            if (resolvedUrl) {
                group.image_url = resolvedUrl
            }
        } else {
            const cleanTarget = target.startsWith('part:')
                ? target.slice(5)
                : target
            const [sStr, pStr] = cleanTarget.split(':')
            const sIdx = Number(sStr)
            const pIdx = Number(pStr)
            const targetPart = mapped[sIdx]?.parts[pIdx]
            if (!targetPart?.id) continue
            targetPartId = targetPart.id
            if (!resolvedUrl && img.data_url) {
                try {
                    const fileObj = await dataUrlToFile(
                        img.data_url,
                        img.name,
                        img.mime_type
                    )
                    const key = getFileKey(targetPartId, 'image')
                    newFiles[key] = fileObj
                    resolvedUrl = `file:${key}`
                } catch {
                    continue
                }
            }
            if (resolvedUrl) {
                targetPart.passage = {
                    ...(targetPart.passage ?? {
                        title: targetPart.name,
                        content_type: 'reading_passage',
                        text_content: '',
                    }),
                    image_url: resolvedUrl,
                }
            }
        }
    }

    return newFiles
}

export interface ImportedPartAssets {
    audioFile?: File
    transcript?: string
    imageFile?: File
}

export function applyImportedPartAssets(
    mapped: TestSectionCreatePayload[],
    partAssets: Record<string, ImportedPartAssets>,
    getFileKey: (partId: string, type: 'audio' | 'image') => string
): Record<string, File> {
    const newFiles: Record<string, File> = {}

    Object.entries(partAssets).forEach(([coord, assets]) => {
        const [sStr, pStr] = coord.split(':')
        const sIdx = Number(sStr)
        const pIdx = Number(pStr)
        const targetPart = mapped[sIdx]?.parts[pIdx]
        if (!targetPart?.id) return

        const existingPassage = targetPart.passage ?? {
            title: targetPart.name,
            content_type: 'listening_audio' as const,
            text_content: '',
        }

        let nextAudioUrl = existingPassage.audio_url
        let nextImageUrl = existingPassage.image_url
        let nextContent = existingPassage.text_content

        if (assets.audioFile) {
            const key = getFileKey(targetPart.id, 'audio')
            newFiles[key] = assets.audioFile
            nextAudioUrl = `file:${key}`
        }

        if (assets.imageFile) {
            const key = getFileKey(targetPart.id, 'image')
            newFiles[key] = assets.imageFile
            nextImageUrl = `file:${key}`
        }

        if (typeof assets.transcript === 'string' && assets.transcript.trim()) {
            nextContent = assets.transcript.trim()
        }

        targetPart.passage = {
            ...existingPassage,
            audio_url: nextAudioUrl,
            image_url: nextImageUrl,
            text_content: nextContent,
        }
    })

    return newFiles
}
