import type { RegionId } from '../lib/regions'

/**
 * Drapeaux dessinés en SVG (pas d'image à télécharger).
 * La tête de Maure corse est un dessin original, d'après les attributs traditionnels du drapeau.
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
  if (region === 'alsace')
    // Rot un Wiss : rouge et blanc
    return (
      <svg {...common} viewBox="0 0 45 30" aria-label="Drapeau alsacien (Rot un Wiss)">
        <rect width="45" height="30" fill="#fff" />
        <rect width="45" height="15" fill="#E2001A" />
      </svg>
    )
  if (region === 'occitanie') {
    // Croix occitane : vidée (on voit le rouge au centre), avec trois boules d'or au bout de chaque branche
    const turns = [0, 90, 180, 270]
    return (
      <svg {...common} viewBox="0 0 150 100" aria-label="Drapeau occitan (croix occitane)">
        <rect width="150" height="100" fill="#C8102E" />
        <g transform="translate(75 50)" fill="#FCD116">
          <path
            fill="none" stroke="#FCD116" strokeWidth="4.2" strokeLinejoin="round"
            d="M-5 -5Q-7 -18 -15 -25Q-5 -27 0 -36Q5 -27 15 -25Q7 -18 5 -5Q18 -7 25 -15Q27 -5 36 0Q27 5 25 15Q18 7 5 5Q7 18 15 25Q5 27 0 36Q-5 27 -15 25Q-7 18 -5 5Q-18 7 -25 15Q-27 5 -36 0Q-27 -5 -25 -15Q-18 -7 -5 -5Z"
          />
          {turns.map((a) => (
            <g key={a} transform={`rotate(${a})`}>
              <circle cx="0" cy="-39" r="4" />
              <circle cx="-17" cy="-27" r="4" />
              <circle cx="17" cy="-27" r="4" />
            </g>
          ))}
        </g>
      </svg>
    )
  }
  // Bandera corse : tête de Maure de profil, cheveux crépus, bandeau blanc sur le front noué à la nuque
  return (
    <svg {...common} viewBox="0 0 300 200" aria-label="Drapeau corse (tête de Maure)">
      <rect width="300" height="200" fill="#fff" />
      <g transform="translate(-23.5 -16.5) scale(1.13)" strokeLinecap="round" strokeLinejoin="round">
        <path fill="#000" d="M106 65A6.5 6.5 0 0 1 109 56A6.5 6.5 0 0 1 113 47A6.5 6.5 0 0 1 119 39A6.5 6.5 0 0 1 127 32A6.5 6.5 0 0 1 135 28A6.5 6.5 0 0 1 145 25A6.5 6.5 0 0 1 154 25A6.5 6.5 0 0 1 164 27A6.5 6.5 0 0 1 173 31A6.5 6.5 0 0 1 181 37A6.5 6.5 0 0 1 187 44A6.5 6.5 0 0 1 192 53A6.5 6.5 0 0 1 195 62A6.5 6.5 0 0 1 196 72A6.5 6.5 0 0 1 195 82A6.5 6.5 0 0 1 192 92C190 104 187 112 186 120C185 136 190 152 200 166C186 164 176 172 164 181C154 173 140 170 124 174C131 166 134 160 133 154C126 157 116 158 109 155C102 152 101 146 103 141C104 138 103 136 101 135C97 134 95 130 98 127L102 125L97 123C93 120 95 115 100 113C101 112 101 111 100 110C95 111 90 109 91 105C93 100 100 95 103 88C104 84 102 81 103 77Z" />
        <g fill="#fff" stroke="#000" strokeWidth="2.5">
          <path d="M193 94C199 98 202 105 202 113C202 121 200 127 204 135C196 133 191 126 191 117C191 109 192 102 190 97Z" />
          <path d="M193 88C201 86 208 90 212 97C216 105 217 114 224 121C215 122 208 118 204 111C201 105 198 100 193 98Z" />
          <path d="M102 62C118 57 134 57 150 61C168 65 184 74 197 87L192 101C179 88 164 80 147 76C131 72 116 73 102 78C100 73 100 67 102 62Z" />
          <path d="M190 85C195 82 201 86 201 92C201 98 195 102 190 99C186 96 186 88 190 85Z" />
        </g>
        <path fill="none" stroke="#000" strokeWidth="1.6" d="M104 70C120 65 136 65 151 69C166 73 180 81 192 92" />
        <path fill="#fff" d="M106 93C110 88 117 88 121 92C116 96 110 96 106 93Z" />
        <circle fill="#000" cx="111.5" cy="92" r="2.6" />
        {/* sourcil, bouche, narine, oreille */}
        <g fill="none" stroke="#fff" strokeWidth="2">
          <path d="M104 85C110 81 118 81 124 85" />
          <path d="M101 125C106 124 110 125 114 127" />
          <path d="M100 110C104 110 107 107 106 103" />
          <path d="M155 98C158 90 170 91 170 101C170 109 163 111 162 118C160 122 155 120 155 115" />
          <path d="M160 101C163 98 166 101 164 105" />
        </g>
      </g>
    </svg>
  )
}
