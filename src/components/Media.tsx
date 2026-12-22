import { useMediaUrl } from '../lib/useMediaUrl'

export default function Media({ kind, src, alt = '' }: { kind: 'image' | 'audio' | 'video'; src: string; alt?: string }) {
  const url = useMediaUrl(src)
  if (kind === 'image') return <img src={url} alt={alt} />
  return kind === 'video' ? <video controls src={url} /> : <audio controls src={url} />
}
