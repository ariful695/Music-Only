import type { MusicTrack } from '../types/media';

function encodeSvgDataUrl(svg: string): string {
  return `data:image/svg+xml;utf8,${encodeURIComponent(svg)}`;
}

/**
 * Generates crisp, zero-failure SVG cover artwork matching Metrolist & Euthopiar aesthetics
 * (Fig 6 Cyan Shape of You, Fig 7 Coral Blinding Lights, Fig 8 Warm-Gold TURU R9, Fig 9 Peach FUNK POWER, etc.)
 */
export function buildAlbumArtDataUrl(
  title: string,
  artist: string,
  style: MusicTrack['artStyle'],
  colors: [string, string, string]
): string {
  const [c1, c2, c3] = colors;
  const safeTitle = title.replace(/&/g, '&amp;').replace(/</g, '&lt;').slice(0, 22);
  const safeArtist = artist.replace(/&/g, '&amp;').replace(/</g, '&lt;').slice(0, 26);

  if (style === 'cyan-dots') {
    return encodeSvgDataUrl(`
      <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 400 400">
        <defs>
          <radialGradient id="g" cx="50%" cy="45%" r="65%">
            <stop offset="0%" stop-color="${c2}"/>
            <stop offset="100%" stop-color="${c1}"/>
          </radialGradient>
        </defs>
        <rect width="400" height="400" fill="url(#g)"/>
        <path d="M0 90 Q120 40 240 110 T400 80 L400 400 L0 400 Z" fill="${c3}" opacity="0.22"/>
        <circle cx="200" cy="140" r="34" fill="#06121A"/>
        <circle cx="200" cy="255" r="34" fill="#06121A"/>
        <text x="200" y="205" text-anchor="middle" font-family="sans-serif" font-weight="800" font-size="22" letter-spacing="5" fill="#06121A">${safeTitle.toUpperCase()}</text>
      </svg>
    `);
  }

  if (style === 'coral-duo') {
    return encodeSvgDataUrl(`
      <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 400 400">
        <defs>
          <linearGradient id="bg" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" stop-color="#1A0507"/>
            <stop offset="55%" stop-color="${c1}"/>
            <stop offset="100%" stop-color="#2D070C"/>
          </linearGradient>
        </defs>
        <rect width="400" height="400" fill="url(#bg)"/>
        <circle cx="145" cy="185" r="95" fill="${c2}" opacity="0.32"/>
        <circle cx="255" cy="175" r="105" fill="${c3}" opacity="0.28"/>
        <path d="M90 360 C110 250 185 245 205 360 Z" fill="#0D0304" opacity="0.88"/>
        <path d="M195 360 C215 235 300 235 320 360 Z" fill="#180508" opacity="0.92"/>
        <circle cx="150" cy="175" r="46" fill="#2A090E"/>
        <circle cx="255" cy="165" r="48" fill="#3B0D14"/>
        <text x="24" y="54" font-family="sans-serif" font-weight="800" font-style="italic" font-size="30" fill="#FFE4E6">${safeTitle}</text>
        <text x="24" y="374" font-family="sans-serif" font-weight="600" font-size="16" fill="#FDA4AF">${safeArtist}</text>
      </svg>
    `);
  }

  if (style === 'gold-manga') {
    return encodeSvgDataUrl(`
      <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 400 400">
        <rect width="400" height="400" fill="#FAF6E8"/>
        <rect x="18" y="18" width="364" height="364" fill="none" stroke="#18181B" stroke-width="5"/>
        <path d="M55 340 L125 90 L285 110 L265 340 Z" fill="${c1}" opacity="0.45"/>
        <path d="M95 160 L195 120 L250 185 L220 285 L125 270 Z" fill="#18181B"/>
        <path d="M125 180 L190 155 L225 205 L195 250 L140 240 Z" fill="#FDE047"/>
        <path d="M148 195 L200 188 L195 215 L155 218 Z" fill="#18181B"/>
        <text x="348" y="60" writing-mode="tb" font-family="sans-serif" font-weight="900" font-size="44" fill="#18181B">TURU R9</text>
        <text x="34" y="366" font-family="sans-serif" font-weight="800" font-size="18" fill="#18181B">${safeArtist.toUpperCase()}</text>
      </svg>
    `);
  }

  if (style === 'peach-crest') {
    return encodeSvgDataUrl(`
      <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 400 400">
        <defs>
          <linearGradient id="pbg" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stop-color="#23120D"/>
            <stop offset="50%" stop-color="${c1}"/>
            <stop offset="100%" stop-color="#170C08"/>
          </linearGradient>
        </defs>
        <rect width="400" height="400" fill="url(#pbg)"/>
        <polygon points="200,55 320,130 290,315 200,355 110,315 80,130" fill="#1C100B" stroke="${c2}" stroke-width="5"/>
        <text x="200" y="135" text-anchor="middle" font-family="sans-serif" font-weight="900" font-size="44" fill="#FDE8D7">FUNK</text>
        <text x="200" y="218" text-anchor="middle" font-family="sans-serif" font-weight="900" font-size="68" fill="${c2}">7</text>
        <text x="200" y="286" text-anchor="middle" font-family="sans-serif" font-weight="900" font-size="42" fill="#FDE8D7">POWER</text>
      </svg>
    `);
  }

  return encodeSvgDataUrl(`
    <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 400 400">
      <defs>
        <linearGradient id="ag" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stop-color="${c1}"/>
          <stop offset="55%" stop-color="${c2}"/>
          <stop offset="100%" stop-color="${c3}"/>
        </linearGradient>
      </defs>
      <rect width="400" height="400" fill="url(#ag)"/>
      <circle cx="290" cy="110" r="130" fill="#FFFFFF" opacity="0.12"/>
      <circle cx="110" cy="300" r="150" fill="#000000" opacity="0.28"/>
      <rect x="28" y="268" width="344" height="104" rx="20" fill="#000000" opacity="0.52"/>
      <text x="48" y="314" font-family="sans-serif" font-weight="800" font-size="24" fill="#FFFFFF">${safeTitle}</text>
      <text x="48" y="348" font-family="sans-serif" font-weight="600" font-size="16" fill="#E2E8F0">${safeArtist}</text>
    </svg>
  `);
}
