export function DuelScene() {
  return (
    <svg viewBox="0 0 440 200" className="duel-scene" role="img" aria-label="A desk job on one side and a startup on the other">
      <g className="scene-grid" aria-hidden="true">
        {Array.from({ length: 8 }, (_, index) => (
          <line key={`v-${index}`} x1={28 + index * 55} y1="0" x2={28 + index * 55} y2="200" />
        ))}
        <line x1="0" y1="100" x2="440" y2="100" />
      </g>

      <g className="scene-job">
        <rect x="42" y="108" width="118" height="8" className="scene-desk" />
        <rect x="52" y="116" width="6" height="38" className="scene-leg" />
        <rect x="144" y="116" width="6" height="38" className="scene-leg" />
        <rect x="82" y="64" width="44" height="36" rx="2" className="scene-monitor" />
        <path d="M104 100v8M96 108h16" className="scene-line" />
        <circle cx="104" cy="46" r="11" className="scene-head" />
        <path d="M90 82c2-8 7-12 14-12s12 4 14 12" className="scene-body" />
        <path d="M160 52h38M160 64h26M160 76h32" className="scene-line faint" />
        <rect x="206" y="40" width="28" height="18" rx="2" className="scene-doc" />
        <rect x="206" y="64" width="28" height="18" rx="2" className="scene-doc is-warn" />
        <rect x="206" y="88" width="28" height="18" rx="2" className="scene-doc" />
        <path d="M234 49h20M234 73h20M234 97h20" className="scene-line dotted" />
        <circle cx="264" cy="49" r="3" className="scene-dot is-hot" />
        <circle cx="264" cy="73" r="3" className="scene-dot is-bad" />
        <circle cx="264" cy="97" r="3" className="scene-dot" />
        <text x="42" y="184" className="scene-label">THE JOB</text>
        <text x="42" y="30" className="scene-micro">SURVIVE THE ROOM</text>
      </g>

      <g className="scene-startup">
        <path d="M306 148h54l-8 14h-38Z" className="scene-desk" />
        <path d="M312 112h42l8 36h-58Z" className="scene-monitor" />
        <path d="M333 84c18-14 30-4 30 10 0 9-9 16-22 22l-8-8c6-13 13-22 22-22" className="scene-rocket" />
        <circle cx="352" cy="94" r="4" className="scene-dot is-hot" />
        <path d="M322 74c-6 6-9 14-10 24M344 70c8 6 12 14 13 24" className="scene-line faint" />
        <circle cx="392" cy="58" r="3" className="scene-dot is-cyan" />
        <circle cx="408" cy="78" r="3" className="scene-dot is-cyan" />
        <circle cx="384" cy="94" r="3" className="scene-dot" />
        <circle cx="414" cy="104" r="3" className="scene-dot is-cyan" />
        <path d="M376 56h22M386 76h20M368 92h10M398 102h10" className="scene-line dotted" />
        <text x="306" y="184" className="scene-label">THE STARTUP</text>
        <text x="306" y="30" className="scene-micro">FIND THE MARKET</text>
      </g>

      <g className="scene-divider">
        <path d="M220 20v160" className="scene-line" />
        <circle cx="220" cy="100" r="17" />
        <text x="220" y="105" textAnchor="middle" className="scene-vs">VS</text>
      </g>
    </svg>
  );
}

export function JobScene() {
  return (
    <svg viewBox="0 0 360 130" className="arena-scene" role="img" aria-label="You at a desk under three reporting lines">
      <g className="scene-grid" aria-hidden="true">
        {Array.from({ length: 7 }, (_, index) => (
          <line key={`v-${index}`} x1={24 + index * 52} y1="0" x2={24 + index * 52} y2="130" />
        ))}
        <line x1="0" y1="65" x2="360" y2="65" />
      </g>
      <rect x="26" y="86" width="78" height="6" className="scene-desk" />
      <rect x="34" y="92" width="4" height="24" className="scene-leg" />
      <rect x="92" y="92" width="4" height="24" className="scene-leg" />
      <rect x="50" y="60" width="28" height="22" rx="2" className="scene-monitor" />
      <circle cx="64" cy="40" r="8" className="scene-head" />
      <path d="M52 66c1-6 5-9 12-9s11 3 12 9" className="scene-body" />
      <path d="M128 40h58M128 56h42M128 72h50" className="scene-line faint" />
      <rect x="188" y="28" width="36" height="20" rx="2" className="scene-doc" />
      <text x="206" y="42" textAnchor="middle" className="scene-node-label">MGR</text>
      <rect x="188" y="64" width="36" height="20" rx="2" className="scene-doc is-warn" />
      <text x="206" y="78" textAnchor="middle" className="scene-node-label">SKIP</text>
      <rect x="250" y="46" width="36" height="20" rx="2" className="scene-doc is-bad" />
      <text x="268" y="60" textAnchor="middle" className="scene-node-label">SHADOW</text>
      <path d="M224 50h26M224 74h26" className="scene-line dotted" />
      <path d="M286 56h24" className="scene-line dotted" />
      <circle cx="314" cy="56" r="3" className="scene-dot is-bad" />
      <circle cx="336" cy="34" r="2.4" className="scene-dot is-hot" />
      <circle cx="340" cy="86" r="2.4" className="scene-dot is-muted" />
      <text x="26" y="124" className="scene-micro">READ THE ROOM</text>
    </svg>
  );
}

export function StartupScene() {
  return (
    <svg viewBox="0 0 360 130" className="arena-scene" role="img" aria-label="A product with users arriving through a narrow channel">
      <g className="scene-grid" aria-hidden="true">
        {Array.from({ length: 7 }, (_, index) => (
          <line key={`v-${index}`} x1={24 + index * 52} y1="0" x2={24 + index * 52} y2="130" />
        ))}
        <line x1="0" y1="65" x2="360" y2="65" />
      </g>
      <path d="M46 94h62l-8 18H54Z" className="scene-desk" />
      <path d="M54 62h46l8 32H46Z" className="scene-monitor" />
      <path d="M78 38c16-12 27-4 27 8 0 8-8 14-19 19l-7-7c5-11 11-18 19-18" className="scene-rocket" />
      <circle cx="94" cy="47" r="3.4" className="scene-dot is-hot" />
      <path d="M132 70h70" className="scene-line dotted" />
      <path d="M202 44c18 0 18 42 36 42s18-42 36-42" className="scene-line is-cyan" />
      <path d="M202 86c18 0 18-42 36-42s18 42 36 42" className="scene-line is-cyan faint" />
      <rect x="274" y="55" width="34" height="16" rx="2" className="scene-doc" />
      <text x="291" y="66" textAnchor="middle" className="scene-node-label">FIT</text>
      <circle cx="324" cy="36" r="2.6" className="scene-dot is-cyan" />
      <circle cx="340" cy="54" r="2.6" className="scene-dot is-cyan" />
      <circle cx="326" cy="76" r="2.6" className="scene-dot" />
      <circle cx="344" cy="96" r="2.6" className="scene-dot is-muted" />
      <text x="46" y="124" className="scene-micro">COMPOUND OR DIE</text>
    </svg>
  );
}
