import { useState } from 'react'
import { docFilled } from '../lib/api'
import { MAX_AUDIO_MB, storeAudio, storeImage } from '../lib/files'
import { STORED } from '../lib/supabase'
import Media from './Media'
import { DOC_LABELS, type VillageDocument } from '../lib/types'

interface Props {
  doc: VillageDocument
  onChange: (update: (d: VillageDocument) => VillageDocument) => void
  onRemove?: () => void
}

export default function DocumentEditor({ doc, onChange, onRemove }: Props) {
  const [err, setErr] = useState('')
  const meta = DOC_LABELS[doc.kind]
  const media = doc.media ?? { type: 'audio' as const }
  const patch = (p: Partial<VillageDocument>) => onChange((d) => ({ ...d, ...p }))
  const patchMedia = (p: Partial<typeof media>) => onChange((d) => ({ ...d, media: { type: 'audio', ...d.media, ...p } }))

  /** Traite les fichiers choisis puis vide le champ, pour pouvoir redéposer le même. */
  const onFiles = (handle: (files: File[]) => Promise<void>) => async (e: React.ChangeEvent<HTMLInputElement>) => {
    const input = e.target
    setErr('')
    try {
      await handle([...(input.files ?? [])])
    } catch (x) {
      setErr((x as Error).message)
    }
    input.value = ''
  }

  return (
    <details className="card editor-doc">
      <summary>{docFilled(doc) ? '✅' : '⬜'} {meta.icon} {meta.label}{doc.title && ` – ${doc.title}`}</summary>
      <div className="form">
        <label>Titre<input value={doc.title} onChange={(e) => patch({ title: e.target.value })} /></label>
        <label>
          Langue du texte
          <select value={doc.lang} onChange={(e) => patch({ lang: e.target.value })}>
            <option value="fr">Français</option>
            <option value="co">Corse</option>
          </select>
        </label>
        <label>
          Texte (une ligne par paragraphe)
          <textarea rows={6} value={doc.paragraphs.join('\n')} onChange={(e) => patch({ paragraphs: e.target.value ? e.target.value.split('\n') : [] })} />
        </label>

        <label>
          Ajouter des photos ou des dessins
          <input
            type="file"
            accept="image/*"
            multiple
            onChange={onFiles(async (files) => {
              for (const f of files) {
                const src = await storeImage(f)
                onChange((d) => ({ ...d, images: [...(d.images ?? []), { src, caption: '' }] }))
              }
            })}
          />
        </label>
        {doc.images?.map((img, i) => (
          <div className="editor-img" key={i}>
            <Media kind="image" src={img.src} />
            <input
              aria-label={`Légende de l'image ${i + 1}`}
              placeholder="Légende (ex. Dessin de Lisa, CM1)"
              value={img.caption ?? ''}
              onChange={(e) => patch({ images: doc.images!.map((m, j) => (j === i ? { ...m, caption: e.target.value } : m)) })}
            />
            <button type="button" className="link" onClick={() => patch({ images: doc.images!.filter((_, j) => j !== i) })}>Retirer</button>
          </div>
        ))}

        {doc.kind === 'langue-corse' && (
          <>
            <label>
              Type d'enregistrement
              <select value={media.type} onChange={(e) => patchMedia({ type: e.target.value as 'audio' | 'video', src: undefined })}>
                <option value="audio">Audio</option>
                <option value="video">Vidéo</option>
              </select>
            </label>
            {media.src && (media.src.startsWith('data:') || media.src.startsWith(STORED)) ? (
              <div>
                <Media kind="audio" src={media.src} />
                <button type="button" className="link" onClick={() => patchMedia({ src: undefined })}>Retirer l'enregistrement</button>
              </div>
            ) : (
              <>
                {media.type === 'audio' && (
                  <label>
                    Déposer un enregistrement ({MAX_AUDIO_MB} Mo maximum)
                    <input type="file" accept="audio/*" onChange={onFiles(async ([f]) => { if (f) patchMedia({ src: await storeAudio(f) }) })} />
                  </label>
                )}
                <label>
                  Adresse du fichier {media.type === 'video' ? 'vidéo (.mp4)' : 'audio (.mp3)'} en ligne
                  <input
                    type="url"
                    pattern="https?://.*"
                    placeholder="https://…"
                    value={media.src ?? ''}
                    onChange={(e) => patchMedia({ src: e.target.value || undefined })}
                    // déplie le bloc, sinon l'erreur de saisie resterait invisible
                    onInvalid={(e) => { e.currentTarget.closest('details')!.open = true }}
                  />
                </label>
              </>
            )}
            <label>Texte de l'enregistrement en corse<textarea rows={3} lang="co" value={media.transcript ?? ''} onChange={(e) => patchMedia({ transcript: e.target.value })} /></label>
            <label>Traduction en français<textarea rows={3} value={media.translation ?? ''} onChange={(e) => patchMedia({ translation: e.target.value })} /></label>
          </>
        )}
        {err && <p className="error" role="alert">{err}</p>}
        {onRemove && <button type="button" className="link" onClick={onRemove}>Supprimer ce document</button>}
      </div>
    </details>
  )
}
