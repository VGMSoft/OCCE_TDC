import { useEffect, useState } from 'react'
import { STORED, signedUrl } from './supabase'

/** Adresse affichable d'un média : fichier du site, lien, data URL ou fichier privé du serveur. */
export function useMediaUrl(src: string): string | undefined {
  const stored = src.startsWith(STORED)
  const [url, setUrl] = useState<{ src: string; url: string } | null>(null)
  useEffect(() => {
    if (!stored) return
    let alive = true
    signedUrl(src).then((u) => { if (alive) setUrl({ src, url: u }) }, () => {})
    return () => { alive = false }
  }, [src, stored])
  if (stored) return url?.src === src ? url.url : undefined
  return /^(https?:|data:)/.test(src) ? src : `${import.meta.env.BASE_URL}${src}`
}
