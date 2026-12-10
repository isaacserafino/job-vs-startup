export function HeroSchematic() {
  return (
    <figure className="hero-schematic">
      <figcaption className="schematic-head">
        <span className="mono-label">Structural map</span>
        <span className="mono-label">One clock / two exits</span>
      </figcaption>
      <svg viewBox="0 0 520 240" role="img" aria-label="Diagram comparing the applicant ladder and the founder market channel">
        <g className="schematic-grid" aria-hidden="true">
          {Array.from({ length: 9 }, (_, index) => (
            <line key={`v-${index}`} x1={24 + index * 58} y1="0" x2={24 + index * 58} y2="240" />
          ))}
          {Array.from({ length: 5 }, (_, index) => (
            <line key={`h-${index}`} x1="0" y1={28 + index * 46} x2="520" y2={28 + index * 46} />
          ))}
        </g>

        <line x1="260" y1="20" x2="260" y2="220" className="schematic-divider" />

        <g className="schematic-track">
          <text x="26" y="23" className="schematic-label schematic-label-a">
            APPLICANT
          </text>
          <text x="26" y="224" className="schematic-caption">
            FIXED INTERFACE
          </text>

          <path d="M58 46V202" className="schematic-rail" />
          <path d="M58 46V202" className="schematic-flow" />

          {[46, 85, 124, 163, 202].map((y, index) => (
            <g key={y} className={index === 2 ? 'schematic-node is-hot' : 'schematic-node'} style={{ animationDelay: `${index * 420}ms` }}>
              <circle cx="58" cy={y} r="8" />
              <circle cx="58" cy={y} r="2" className="schematic-node-core" />
              <text x="80" y={y + 4} className="schematic-node-label">
                S{index}
              </text>
            </g>
          ))}

          <path d="M66 85l44-24" className="schematic-hazard-line" />
          <path d="M66 124l62 20" className="schematic-hazard-line is-bad" />
          <path d="M66 163l48 28" className="schematic-hazard-line" />
          <circle cx="112" cy="60" r="3" className="schematic-hazard-dot" />
          <circle cx="130" cy="145" r="3" className="schematic-hazard-dot is-bad" />
          <circle cx="116" cy="192" r="3" className="schematic-hazard-dot is-muted" />
          <text x="142" y="64" className="schematic-micro">
            STATUS
          </text>
          <text x="142" y="149" className="schematic-micro">
            BACKCHANNEL
          </text>
          <text x="142" y="196" className="schematic-micro">
            LITERAL TRAP
          </text>
        </g>

        <g className="schematic-track">
          <text x="286" y="23" className="schematic-label schematic-label-b">
            FOUNDER
          </text>
          <text x="286" y="224" className="schematic-caption">
            PASSIVE CHANNEL
          </text>

          <rect x="286" y="103" width="42" height="42" className="schematic-product" />
          <path d="M328 124C374 124 386 90 424 86H488" className="schematic-trajectory" />
          <path d="M328 124C374 124 386 90 424 86H488" className="schematic-flow is-b" />

          <path d="M286 170H488" className="schematic-market" />
          <path d="M286 170H488" className="schematic-flow is-market" />

          {[
            [334, 166, 1],
            [360, 173, 1],
            [386, 164, 1],
            [412, 171, 1],
            [438, 166, 1],
            [464, 172, 1],
          ].map(([x, y, index]) => (
            <circle key={`${x}-${y}`} cx={x} cy={y} r="2.4" className="schematic-user" style={{ animationDelay: `${index * 320}ms` }} />
          ))}

          <circle cx="424" cy="86" r="10" className="schematic-users-node" />
          <circle cx="424" cy="86" r="3" className="schematic-users-core" />
          <text x="442" y="72" className="schematic-micro">
            TRACTION?
          </text>
          <text x="440" y="156" className="schematic-micro">
            MOSTLY VOID
          </text>
        </g>
      </svg>
    </figure>
  );
}

export function TrackGlyph({ track }: { track: 'APPLICANT' | 'FOUNDER' }) {
  if (track === 'APPLICANT') {
    return (
      <svg viewBox="0 0 440 126" className="track-glyph" role="img" aria-label="Applicant org chart with hazard routes">
        <g className="glyph-grid" aria-hidden="true">
          {Array.from({ length: 8 }, (_, index) => (
            <line key={`v-${index}`} x1={32 + index * 54} y1="0" x2={32 + index * 54} y2="126" />
          ))}
          <line x1="0" y1="63" x2="440" y2="63" />
        </g>
        <rect x="30" y="45" width="50" height="36" className="glyph-you" />
        <text x="55" y="67" textAnchor="middle" className="glyph-label">
          YOU
        </text>
        <path d="M80 63h58" className="glyph-line" />
        <rect x="138" y="37" width="74" height="30" className="glyph-node" />
        <text x="175" y="56" textAnchor="middle" className="glyph-label">
          MANAGER
        </text>
        <path d="M212 52h46M212 52l46 26M212 52l46-22" className="glyph-line" />
        <rect x="258" y="18" width="64" height="24" className="glyph-node" />
        <text x="290" y="34" textAnchor="middle" className="glyph-label">
          SKIP
        </text>
        <rect x="258" y="54" width="64" height="24" className="glyph-node is-bad" />
        <text x="290" y="70" textAnchor="middle" className="glyph-label">
          SHADOW
        </text>
        <rect x="258" y="88" width="64" height="24" className="glyph-node" />
        <text x="290" y="104" textAnchor="middle" className="glyph-label">
          HR
        </text>
        <path d="M322 30h44M322 66h44M322 100h44" className="glyph-hazard" />
        <circle cx="378" cy="30" r="4" className="glyph-dot is-hot" />
        <circle cx="378" cy="66" r="4" className="glyph-dot is-bad" />
        <circle cx="378" cy="100" r="4" className="glyph-dot" />
        <text x="394" y="34" className="glyph-micro">
          STATUS
        </text>
        <text x="394" y="70" className="glyph-micro">
          AMBUSH
        </text>
        <text x="394" y="104" className="glyph-micro">
          TRAP
        </text>
      </svg>
    );
  }

  return (
    <svg viewBox="0 0 440 126" className="track-glyph" role="img" aria-label="Founder product moving through a narrow passive discovery channel">
      <g className="glyph-grid" aria-hidden="true">
        {Array.from({ length: 8 }, (_, index) => (
          <line key={`v-${index}`} x1={32 + index * 54} y1="0" x2={32 + index * 54} y2="126" />
        ))}
        <line x1="0" y1="63" x2="440" y2="63" />
      </g>
      <rect x="30" y="42" width="54" height="42" className="glyph-product" />
      <text x="57" y="67" textAnchor="middle" className="glyph-label">
        SHIP
      </text>
      <path d="M84 63H144" className="glyph-line" />
      <path d="M144 22C198 22 198 104 252 104" className="glyph-line is-cyan" />
      <path d="M144 104C198 104 198 22 252 22" className="glyph-line is-cyan" />
      <rect x="252" y="48" width="52" height="30" className="glyph-node" />
      <text x="278" y="67" textAnchor="middle" className="glyph-label">
        CHANNEL
      </text>
      <path d="M304 63h62" className="glyph-line" />
      <circle cx="390" cy="34" r="3" className="glyph-user" />
      <circle cx="418" cy="54" r="3" className="glyph-user" />
      <circle cx="382" cy="76" r="3" className="glyph-user" />
      <circle cx="412" cy="94" r="3" className="glyph-user" />
      <circle cx="366" cy="20" r="3" className="glyph-user is-muted" />
      <circle cx="430" cy="112" r="3" className="glyph-user is-muted" />
      <path d="M366 63h34" className="glyph-hazard" />
      <circle cx="400" cy="63" r="5" className="glyph-dot is-hot" />
      <text x="352" y="18" className="glyph-micro">
        USERS?
      </text>
      <text x="352" y="120" className="glyph-micro">
        MARKET VOID
      </text>
    </svg>
  );
}
