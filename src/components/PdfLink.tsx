import { useEffect, useState } from 'react'
import { STORED, signedUrl } from '../lib/supabase'

const PDF_DATA = 'data:application/pdf;base64,'

/** Lien vers un PDF déposé par une école : seuls nos deux formats d'adresse sont acceptés. */
export default function PdfLink({ src, name }: { src: string; name: string }) {
  const [url, setUrl] = useState<string>()
  useEffect(() => {
    let alive = true
    let blobUrl = ''
    if (src.startsWith(STORED)) signedUrl(src).then((u) => { if (alive) setUrl(u) }, () => {})
    else if (src.startsWith(PDF_DATA)) {
      // les navigateurs refusent d'ouvrir une adresse « data: » dans un onglet
      const bytes = Uint8Array.from(atob(src.slice(PDF_DATA.length)), (c) => c.charCodeAt(0))
      blobUrl = URL.createObjectURL(new Blob([bytes], { type: 'application/pdf' }))
      setUrl(blobUrl)
    }
    return () => {
      alive = false
      if (blobUrl) URL.revokeObjectURL(blobUrl)
    }
  }, [src])
  return <a className="pdf-link" href={url} target="_blank" rel="noreferrer">📄 {name}</a>
}
