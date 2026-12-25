import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { test } from 'node:test'
import { advice, safeDocuments, safeQuiz, shuffle } from '../../src/lib/content.ts'

test('une fiche mal formée ne fait pas planter la lecture', () => {
  assert.deepEqual(safeDocuments(null), [])
  assert.deepEqual(safeDocuments([null, 3, {}, { id: 'x', kind: 'inconnu' }]), [])
  assert.deepEqual(safeDocuments([{ id: 'histoire', kind: 'histoire' }]), [{ id: 'histoire', kind: 'histoire', title: '', lang: 'fr', paragraphs: [] }])
  assert.deepEqual(safeQuiz([null, { question: 'q' }]), [{ question: 'q', choices: [], answer: -1 }])
})

for (const espace of ['corse', 'pays-basque', 'bretagne', 'alsace', 'occitanie'])
  test(`villages fournis (${espace}) : lus sans perte et complets`, () => {
    const villages = JSON.parse(readFileSync(new URL(`../../public/data/${espace}/villages.json`, import.meta.url), 'utf8'))
    for (const v of villages) {
      assert.deepEqual(safeDocuments(v.documents), v.documents)
      assert.deepEqual(safeQuiz(v.quiz), v.quiz)
      assert.equal(v.documents.length, 5)
      for (const q of v.quiz) assert.ok(q.choices[q.answer], `${v.id} : ${q.question}`)
    }
  })

test('le mélange garde tous les choix', () => {
  assert.deepEqual([...shuffle([0, 1, 2, 3])].sort(), [0, 1, 2, 3])
  assert.deepEqual(shuffle([0, 1, 2], () => 0), [1, 2, 0])
})

test('les conseils suivent le cahier des charges', () => {
  const doc = { id: 'a', kind: 'autre' as const, title: 't', lang: 'fr', paragraphs: ['x'] }
  assert.equal(advice([doc], 'co').length, 3)
  assert.deepEqual(advice([{ ...doc, lang: 'co', images: [{ src: 'stockage:a' }], media: { type: 'audio', src: 'stockage:b' } }], 'co'), [])
})
