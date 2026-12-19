// Lieutenant Ashby, the School's teacher: a bust portrait drawn in code (SVG, no image files), in
// Broadside's look — an oval brass frame like the panels' brass, a dusk sky behind him, a navy
// undress coat of about 1800 with gold buttons, a white stock, side-whiskers and a bicorne worn
// athwartships. Four expressions, made by the brows, the lids, the mouth and the tilt of the head:
//   calm        settled, a faint smile
//   explaining  one brow up, mouth open mid-word, head turned a touch
//   worried     brows drawn up and together, eyes wider, mouth tight
//   proud       eyes creased by a broad smile, chin up

const FACES = {
  calm: {
    tilt: 0,
    browL: 'M70 104 Q80 99 91 102',
    browR: 'M109 102 Q120 99 130 104',
    lidL: 0, lidR: 0, eyeOpen: 1,
    mouth: 'M88 149 Q100 154 112 149',
    mouthFill: null,
    cheek: 0.18,
  },
  explaining: {
    tilt: -3,
    browL: 'M70 103 Q80 99 91 102',
    browR: 'M109 98 Q120 92 131 98',
    lidL: 0, lidR: -1, eyeOpen: 1.04,
    mouth: 'M89 147 Q100 145 111 147 Q106 157 100 157 Q94 157 89 147 Z',
    mouthFill: '#6b2a22',
    cheek: 0.2,
  },
  worried: {
    tilt: 2,
    browL: 'M71 101 Q81 99 91 95',
    browR: 'M109 95 Q119 99 129 101',
    lidL: -2, lidR: -2, eyeOpen: 1.14,
    mouth: 'M90 152 Q100 147 110 152',
    mouthFill: null,
    cheek: 0.1,
  },
  proud: {
    tilt: -4,
    browL: 'M70 101 Q80 96 91 100',
    browR: 'M109 100 Q120 96 130 101',
    lidL: 3, lidR: 3, eyeOpen: 0.72,
    mouth: 'M85 146 Q100 151 115 146 Q110 160 100 160 Q90 160 85 146 Z',
    mouthFill: '#7a2e25',
    teeth: 'M88 148 Q100 152 112 148 L111 151 Q100 155 89 151 Z',
    cheek: 0.32,
  },
};

export const EXPRESSIONS = Object.keys(FACES);

function eye(cx, lid, open, look) {
  // an almond eye: white, iris, pupil, a catch-light, the upper lid's line and lashes' weight
  const h = 6.2 * open;
  const top = 116 - h + lid * 0.6;
  return `
    <path d="M${cx - 9} 116 Q${cx} ${top} ${cx + 9} 116 Q${cx} ${116 + h * 0.75} ${cx - 9} 116 Z" fill="#f4efe6"/>
    <clipPath id="eyeclip${cx}"><path d="M${cx - 9} 116 Q${cx} ${top} ${cx + 9} 116 Q${cx} ${116 + h * 0.75} ${cx - 9} 116 Z"/></clipPath>
    <g clip-path="url(#eyeclip${cx})">
      <circle cx="${cx + look}" cy="116" r="4.6" fill="#4d5d62"/>
      <circle cx="${cx + look}" cy="116" r="4.6" fill="url(#iris)"/>
      <circle cx="${cx + look}" cy="116" r="2.1" fill="#141414"/>
      <circle cx="${cx + look + 1.4}" cy="114.4" r="1.1" fill="#fff" opacity=".9"/>
      <path d="M${cx - 10} ${top - 2} Q${cx} ${top + 3} ${cx + 10} ${top - 2} L${cx + 10} ${top - 8} L${cx - 10} ${top - 8} Z" fill="#c98d6c" opacity=".35"/>
    </g>
    <path d="M${cx - 9.5} 116.3 Q${cx} ${top - 0.6} ${cx + 9.5} 116.3" fill="none" stroke="#2b1a12" stroke-width="1.7" stroke-linecap="round"/>
    <path d="M${cx - 7} ${116 + h * 0.62} Q${cx} ${116 + h * 0.9} ${cx + 7} ${116 + h * 0.62}" fill="none" stroke="#a86a50" stroke-width=".8" opacity=".7"/>`;
}

/**
 * The portrait as an SVG string.
 * @param {keyof typeof FACES} face
 * @param {{ title?: string }} [opts]
 */
export function portrait(face = 'calm', { title = 'Lieutenant Ashby' } = {}) {
  const f = FACES[face] ?? FACES.calm;
  const look = face === 'explaining' ? 1.2 : face === 'worried' ? -0.6 : 0;
  return `<svg class="lt-portrait lt-${face}" viewBox="0 0 200 240" role="img" aria-label="${title}, ${face === 'calm' ? 'calm' : face === 'explaining' ? 'explaining' : face === 'worried' ? 'looking worried' : 'smiling, proud'}">
  <defs>
    <linearGradient id="lt-sky" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0" stop-color="#3b5677"/><stop offset=".62" stop-color="#9b8c74"/><stop offset="1" stop-color="#c9a46a"/>
    </linearGradient>
    <linearGradient id="lt-brass" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0" stop-color="#f3d98b"/><stop offset=".4" stop-color="#b88a2e"/><stop offset=".6" stop-color="#6d4f16"/><stop offset="1" stop-color="#f3d98b"/>
    </linearGradient>
    <radialGradient id="lt-skin" cx=".42" cy=".38" r=".75">
      <stop offset="0" stop-color="#f1c6a3"/><stop offset=".6" stop-color="#dca27e"/><stop offset="1" stop-color="#b57a5a"/>
    </radialGradient>
    <linearGradient id="lt-coat" x1="0" y1="0" x2="1" y2="0">
      <stop offset="0" stop-color="#101a2c"/><stop offset=".45" stop-color="#22345a"/><stop offset="1" stop-color="#0d1524"/>
    </linearGradient>
    <linearGradient id="lt-hat" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0" stop-color="#2a2622"/><stop offset="1" stop-color="#0c0b0a"/>
    </linearGradient>
    <radialGradient id="iris" cx=".4" cy=".35" r=".7"><stop offset="0" stop-color="#8ea6ad"/><stop offset="1" stop-color="#3b4b50"/></radialGradient>
    <pattern id="lt-hatch" width="3" height="3" patternUnits="userSpaceOnUse" patternTransform="rotate(35)">
      <line x1="0" y1="0" x2="0" y2="3" stroke="#000" stroke-width=".7" opacity=".35"/>
    </pattern>
    <clipPath id="lt-oval"><ellipse cx="100" cy="120" rx="86" ry="106"/></clipPath>
    <!-- painterly: light from the left, shading blurred soft, a canvas weave over all -->
    <filter id="lt-soft" x="-50%" y="-50%" width="200%" height="200%"><feGaussianBlur stdDeviation="5"/></filter>
    <filter id="lt-softer" x="-50%" y="-50%" width="200%" height="200%"><feGaussianBlur stdDeviation="9"/></filter>
    <pattern id="lt-canvas" width="4" height="4" patternUnits="userSpaceOnUse" patternTransform="rotate(9)">
      <path d="M0 1 H4" stroke="#4a3a28" stroke-width=".7" opacity=".16"/>
      <path d="M1 0 V4" stroke="#4a3a28" stroke-width=".7" opacity=".13"/>
      <path d="M0 3 H4" stroke="#fff4dc" stroke-width=".5" opacity=".14"/>
      <path d="M3 0 V4" stroke="#fff4dc" stroke-width=".5" opacity=".12"/>
    </pattern>
    <linearGradient id="lt-side" x1="0" y1="0" x2="1" y2="0">
      <stop offset="0" stop-color="#fff1d2" stop-opacity=".55"/><stop offset=".45" stop-color="#fff1d2" stop-opacity="0"/>
      <stop offset=".62" stop-color="#1e140c" stop-opacity="0"/><stop offset="1" stop-color="#1e140c" stop-opacity=".5"/>
    </linearGradient>
  </defs>
  <ellipse cx="100" cy="120" rx="86" ry="106" fill="url(#lt-sky)"/>
  <g clip-path="url(#lt-oval)">
    <g opacity=".55" filter="url(#lt-softer)">
      <ellipse cx="40" cy="70" rx="40" ry="14" fill="#c9cfd6"/><ellipse cx="150" cy="100" rx="36" ry="10" fill="#d8c7a8"/>
      <ellipse cx="60" cy="150" rx="50" ry="12" fill="#e2c391"/>
    </g>
    <g>
    <path d="M0 196 Q40 186 70 192 L130 192 Q160 186 200 196 L200 240 L0 240 Z" fill="#20334f" opacity=".55"/>
    <g transform="rotate(${f.tilt} 100 140)">
      <!-- coat: shoulders, collar, lapels with gold buttons, a white waistcoat and stock -->
      <path d="M22 240 Q26 200 58 188 Q78 181 88 172 L112 172 Q122 181 142 188 Q174 200 178 240 Z" fill="url(#lt-coat)"/>
      <path d="M22 240 Q26 200 58 188 Q78 181 88 172 L112 172 Q122 181 142 188 Q174 200 178 240 Z" fill="url(#lt-hatch)" opacity=".5"/>
      <g filter="url(#lt-soft)">
        <ellipse cx="50" cy="206" rx="22" ry="12" fill="#5d73a0" opacity=".5"/>
        <ellipse cx="158" cy="214" rx="26" ry="18" fill="#05080f" opacity=".6"/>
      </g>
      <path d="M86 174 L100 214 L114 174 Q107 180 100 181 Q93 180 86 174 Z" fill="#efe9dc"/>
      <path d="M88 175 Q100 183 112 175 L110 186 Q100 192 90 186 Z" fill="#fbf8f1"/>
      <path d="M95 186 Q100 198 105 186 L103 196 Q100 202 97 196 Z" fill="#e6dfd0"/>
      <path d="M66 186 L88 174 L100 222 L76 240 L58 240 Z" fill="#1c2b4a"/>
      <path d="M134 186 L112 174 L100 222 L124 240 L142 240 Z" fill="#17243f"/>
      <path d="M66 186 L88 174 L100 222" fill="none" stroke="#e9e3d6" stroke-width="1.6"/>
      <path d="M134 186 L112 174 L100 222" fill="none" stroke="#e9e3d6" stroke-width="1.6"/>
      ${[0, 1, 2].map((i) => `<circle cx="${80 + i * 3.6}" cy="${196 + i * 13}" r="2.6" fill="#e8c35d" stroke="#7a5a1c" stroke-width=".6"/><circle cx="${120 - i * 3.6}" cy="${196 + i * 13}" r="2.6" fill="#e8c35d" stroke="#7a5a1c" stroke-width=".6"/>`).join('')}
      <path d="M58 188 Q66 196 64 214" fill="none" stroke="#000" stroke-width="1" opacity=".4"/>
      <path d="M142 188 Q134 196 136 214" fill="none" stroke="#000" stroke-width="1" opacity=".4"/>
      <!-- neck -->
      <path d="M86 160 L86 178 Q100 186 114 178 L114 160 Z" fill="#c98f6b"/>
      <!-- ears -->
      <path d="M60 116 Q53 113 54 124 Q55 135 64 137 Z" fill="#d49a78"/>
      <path d="M140 116 Q147 113 146 124 Q145 135 136 137 Z" fill="#c98f6b"/>
      <!-- face -->
      <path d="M62 104 Q62 76 100 74 Q138 76 138 104 L137 128 Q134 152 118 163 Q108 169 100 169 Q92 169 82 163 Q66 152 63 128 Z" fill="url(#lt-skin)"/>
      <path d="M118 163 Q134 152 137 128 L138 104 Q140 130 126 156 Z" fill="#9c6248" opacity=".35"/>
      <g filter="url(#lt-soft)">
        <path d="M118 96 Q140 104 136 132 Q132 156 112 166 Q126 140 122 112 Z" fill="#6e3f2c" opacity=".55"/>
        <ellipse cx="82" cy="108" rx="15" ry="11" fill="#fff0de" opacity=".5"/>
        <ellipse cx="80" cy="140" rx="10" ry="8" fill="#ffe6cf" opacity=".35"/>
        <path d="M66 96 Q100 106 134 96 L134 104 Q100 112 66 104 Z" fill="#3b2418" opacity=".35"/>
        <ellipse cx="106" cy="128" rx="5" ry="9" fill="#7d4733" opacity=".45"/>
        <ellipse cx="100" cy="170" rx="16" ry="5" fill="#5a3324" opacity=".55"/>
      </g>
      <ellipse cx="78" cy="134" rx="9" ry="6" fill="#d9765f" opacity="${f.cheek}"/>
      <ellipse cx="122" cy="134" rx="9" ry="6" fill="#d9765f" opacity="${f.cheek}"/>
      <!-- side-whiskers and hair, brushed forward in the fashion of the day -->
      <path d="M62 104 Q60 126 66 142 Q70 132 70 118 Q68 108 70 98 Z" fill="#4a2f1d"/>
      <path d="M138 104 Q140 126 134 142 Q130 132 130 118 Q132 108 130 98 Z" fill="#3e2716"/>
      <path d="M60 106 Q56 74 98 69 Q142 72 141 106 Q136 92 126 89 Q114 84 100 88 Q90 90 84 86 Q76 92 74 98 Q66 96 60 106 Z" fill="#4a2f1d"/>
      <path d="M84 86 Q96 94 126 89" fill="none" stroke="#5d3c25" stroke-width="2" opacity=".8"/>
      <path d="M70 92 Q78 84 86 86 M100 80 Q114 78 124 84 M108 76 Q122 76 132 84" fill="none" stroke="#2a190e" stroke-width="1.1" opacity=".55"/>
      <!-- brows, eyes, nose, mouth -->
      <path d="${f.browL}" fill="none" stroke="#3a2416" stroke-width="3.4" stroke-linecap="round"/>
      <path d="${f.browR}" fill="none" stroke="#3a2416" stroke-width="3.4" stroke-linecap="round"/>
      ${eye(81, f.lidL, f.eyeOpen, look)}
      ${eye(119, f.lidR, f.eyeOpen, look)}
      ${face === 'proud' ? '<path d="M70 121 Q74 124 76 121 M124 121 Q126 124 130 121" fill="none" stroke="#a86a50" stroke-width="1" opacity=".8"/>' : ''}
      <path d="M96 112 Q95 124 93 132" fill="none" stroke="#b97a5c" stroke-width="1.4" stroke-linecap="round" opacity=".8"/>
      <path d="M104 116 Q106 126 107 132" fill="none" stroke="#c48a6a" stroke-width="1" opacity=".5"/>
      <path d="M92 133 Q93 139 98 138 Q100 140 102 138 Q107 139 108 133" fill="none" stroke="#8d5440" stroke-width="1.6" stroke-linecap="round"/>
      <ellipse cx="96" cy="137" rx="1.6" ry="1" fill="#7a4434" opacity=".7"/><ellipse cx="104" cy="137" rx="1.6" ry="1" fill="#7a4434" opacity=".7"/>
      ${f.mouthFill ? `<path d="${f.mouth}" fill="${f.mouthFill}" stroke="#5a2018" stroke-width="1.2" stroke-linejoin="round"/>` : `<path d="${f.mouth}" fill="none" stroke="#7d3a2c" stroke-width="2.4" stroke-linecap="round"/>`}
      ${f.teeth ? `<path d="${f.teeth}" fill="#f6efe2"/>` : ''}
      <path d="M92 160 Q100 164 108 160" fill="none" stroke="#9c6248" stroke-width="1" opacity=".5"/>
      <!-- the bicorne, worn athwartships, with its gold loop and black cockade -->
      <path d="M38 90 Q56 52 100 44 Q144 52 162 90 Q138 74 100 76 Q62 74 38 90 Z" fill="url(#lt-hat)"/>
      <path d="M38 90 Q62 74 100 76 Q138 74 162 90" fill="none" stroke="#c9a24a" stroke-width="2.2"/>
      <path d="M50 78 Q72 58 100 54 Q128 58 150 78" fill="none" stroke="#3a342c" stroke-width="1.2" opacity=".8"/>
      <path d="M58 70 Q80 56 100 54" fill="none" stroke="#5a544c" stroke-width="1" opacity=".5"/>
      <circle cx="120" cy="63" r="7" fill="#141210" stroke="#2c2924" stroke-width="1"/>
      <path d="M120 56 L120 74" stroke="#d9b456" stroke-width="2.6"/>
      <circle cx="120" cy="74" r="2" fill="#e8c35d"/>
      <!-- the hat's sheen on the lit side -->
      <path d="M52 76 Q68 56 96 50" fill="none" stroke="#8a8174" stroke-width="3" opacity=".35" filter="url(#lt-soft)"/>
    </g>
    </g>
    <!-- side light from the left across the whole bust, then the canvas -->
    <rect x="10" y="10" width="180" height="230" fill="url(#lt-side)" opacity=".7"/>
    <rect x="10" y="10" width="180" height="230" fill="url(#lt-canvas)" opacity=".42"/>
  </g>
  <ellipse cx="100" cy="120" rx="86" ry="106" fill="none" stroke="url(#lt-brass)" stroke-width="9"/>
  <ellipse cx="100" cy="120" rx="81" ry="101" fill="none" stroke="#4a3410" stroke-width="1.2" opacity=".7"/>
</svg>`;
}
