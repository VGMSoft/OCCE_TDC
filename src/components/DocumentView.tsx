import { DOC_LABELS, type VillageDocument } from '../lib/types'

const asset = (src: string) => (/^(https?:|data:)/.test(src) ? src : `${import.meta.env.BASE_URL}${src}`)

export default function DocumentView({ doc }: { doc: VillageDocument }) {
  const meta = DOC_LABELS[doc.kind] ?? DOC_LABELS.autre
  return (
    <article className="doc" lang={doc.lang}>
      <p className="doc-kind">{meta.icon} {meta.label}{doc.lang === 'co' && doc.kind !== 'langue-corse' && ' · lingua corsa'}</p>
      <h2>{doc.title}</h2>
      {doc.images?.length ? (
        <div className="doc-images">
          {doc.images.map((img, i) => (
            <figure key={i}>
              <img src={asset(img.src)} alt={img.caption ?? ''} />
              {img.caption && <figcaption>{img.caption}</figcaption>}
            </figure>
          ))}
        </div>
      ) : (
        <div className="img-placeholder">🖍️ Photos et dessins des élèves à venir</div>
      )}
      {doc.paragraphs.map((p, i) => <p key={i}>{p}</p>)}
      {doc.media && (
        <div className="media">
          {doc.media.src ? (
            doc.media.type === 'video' ? (
              <video controls src={asset(doc.media.src)} />
            ) : (
              <audio controls src={asset(doc.media.src)} />
            )
          ) : (
            <div className="img-placeholder">🎙️ Enregistrement {doc.media.type === 'video' ? 'vidéo' : 'audio'} des élèves à venir</div>
          )}
          {doc.media.transcript && (
            <blockquote lang="co">{doc.media.transcript}</blockquote>
          )}
          {doc.media.translation && (
            <details>
              <summary>Traduction en français</summary>
              <p lang="fr">{doc.media.translation}</p>
            </details>
          )}
        </div>
      )}
    </article>
  )
}
