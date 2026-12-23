import type { RegionId } from '../lib/regions'

/**
 * Drapeaux dessinés en SVG (pas d'image à télécharger).
 * La tête de Maure corse est une version simplifiée.
 */
export default function Flag({ region, className }: { region: RegionId; className?: string }) {
  const common = { className, role: 'img' as const, xmlns: 'http://www.w3.org/2000/svg', preserveAspectRatio: 'xMidYMid slice' }
  if (region === 'pays-basque')
    // Ikurriña : fond rouge, sautoir vert, croix blanche
    return (
      <svg {...common} viewBox="0 0 50 28" aria-label="Drapeau basque (ikurriña)">
        <rect width="50" height="28" fill="#D52B1E" />
        <path d="M0 0L50 28M50 0L0 28" stroke="#009B48" strokeWidth="4.3" />
        <path d="M25 0V28M0 14H50" stroke="#fff" strokeWidth="4.3" />
      </svg>
    )
  if (region === 'bretagne') {
    // Gwenn-ha-du : 9 bandes noires et blanches, canton blanc semé de 11 hermines
    const h = 30 / 9
    const ermine = (x: number, y: number) => (
      <g key={`${x}-${y}`} transform={`translate(${x} ${y})`} fill="#000">
        <path d="M0 -1.2C0.7 0.2 1.1 1.3 0.9 2.2L0 1.6L-0.9 2.2C-1.1 1.3 -0.7 0.2 0 -1.2Z" />
        <circle cx="0" cy="-1.9" r="0.42" />
        <circle cx="-0.75" cy="-1.35" r="0.42" />
        <circle cx="0.75" cy="-1.35" r="0.42" />
      </g>
    )
    const spots: [number, number][] = [
      [2.6, 3.4], [6.9, 3.4], [11.2, 3.4], [15.5, 3.4],
      [4.75, 8.2], [9.05, 8.2], [13.35, 8.2],
      [2.6, 13], [6.9, 13], [11.2, 13], [15.5, 13],
    ]
    return (
      <svg {...common} viewBox="0 0 45 30" aria-label="Drapeau breton (Gwenn-ha-du)">
        <rect width="45" height="30" fill="#fff" />
        {[0, 2, 4, 6, 8].map((i) => <rect key={i} y={i * h} width="45" height={h} fill="#000" />)}
        <rect width="18.1" height={h * 5} fill="#fff" />
        {spots.map(([x, y]) => ermine(x, y))}
      </svg>
    )
  }
  // Bandera corse : tête de Maure de profil, bandeau blanc sur le front
  return (
    <svg {...common} viewBox="0 0 45 30" aria-label="Drapeau corse (tête de Maure)">
      <rect width="45" height="30" fill="#fff" />
      <path
        fill="#000"
        d="M24 5.5C29.2 5.5 31.6 9.6 31 14C30.6 17 29.3 19.3 28.3 21L29.6 25.5H18.6L19.8 21.8C18.4 21.3 17.5 20.3 17.8 19.2L17 18.6C16.5 18.1 16.9 17.5 17.3 17.2L16.5 16.6L17.4 15.4C16.7 14.8 15.9 14.2 16.2 13.5C16.9 12.9 17.7 12.3 17.9 11.4C18.4 7.8 20.9 5.5 24 5.5Z"
      />
      <path fill="#fff" d="M17.8 10.2L30.9 9L31.1 11L18.1 12.2Z" />
      <path fill="#fff" d="M30.6 10.1L33.6 13.1L32.6 13.8ZM30.6 10.6L32.6 14.9L31.4 15.1Z" />
    </svg>
  )
}
