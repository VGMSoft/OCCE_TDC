/**
 * Lecture prudente d'une fiche reçue du serveur : ce qui est mal formé est ignoré, pour qu'une
 * seule fiche ne puisse pas bloquer l'affichage des autres. La base fait le même contrôle à
 * l'enregistrement (private.check_content, supabase/1_schema.sql).
 */
import type { DocKind, QuizQuestion, VillageDocument } from './types'

const KINDS: DocKind[] = ['histoire', 'geographie', 'ecole', 'particularite', 'langue-corse', 'autre']

type Raw = Record<string, unknown>
const isObject = (x: unknown): x is Raw => typeof x === 'object' && x !== null && !Array.isArray(x)
const list = (x: unknown): unknown[] => (Array.isArray(x) ? x : [])
const text = (x: unknown): string => (typeof x === 'string' ? x : '')
const strings = (x: unknown): string[] => list(x).filter((s): s is string => typeof s === 'string')

export function safeDocuments(raw: unknown): VillageDocument[] {
  return list(raw).filter(isObject).flatMap((d) => {
    const id = text(d.id)
    const kind = KINDS.find((k) => k === d.kind)
    if (!id || !kind) return []
    const doc: VillageDocument = { id, kind, title: text(d.title), lang: text(d.lang) || 'fr', paragraphs: strings(d.paragraphs) }
    const attached = (x: unknown) => list(x).filter(isObject).filter((f) => text(f.src))
    if (d.images) doc.images = attached(d.images).map((f) => ({ src: text(f.src), caption: text(f.caption) }))
    if (d.files) doc.files = attached(d.files).map((f) => ({ src: text(f.src), name: text(f.name) || 'Document' }))
    if (isObject(d.media))
      doc.media = {
        type: d.media.type === 'video' ? 'video' : 'audio',
        ...(text(d.media.src) && { src: text(d.media.src) }),
        ...(text(d.media.transcript) && { transcript: text(d.media.transcript) }),
        ...(text(d.media.translation) && { translation: text(d.media.translation) }),
      }
    return [doc]
  })
}

export const safeQuiz = (raw: unknown): QuizQuestion[] =>
  list(raw).filter(isObject).map((q) => ({ question: text(q.question), choices: strings(q.choices), answer: typeof q.answer === 'number' ? q.answer : -1 }))

/** Mélange une copie de la liste (Fisher-Yates). */
export function shuffle<T>(items: T[], random: () => number = Math.random): T[] {
  const out = [...items]
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1))
    ;[out[i], out[j]] = [out[j], out[i]]
  }
  return out
}

/** Demandes du cahier des charges qui manquent à une fiche. Ce sont des conseils : ils ne bloquent pas la fiche. */
export function advice(documents: VillageDocument[], regionalLang: string): string[] {
  const out: string[] = []
  if (!documents.some((d) => d.media?.src)) out.push('un enregistrement audio ou vidéo des élèves')
  if (!documents.some((d) => d.images?.length || d.files?.length)) out.push('des photos ou des dessins')
  if (!documents.some((d) => (d.lang === regionalLang && d.paragraphs.length) || d.media?.transcript)) out.push('un texte dans la langue régionale')
  return out
}
