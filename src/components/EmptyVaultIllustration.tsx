export function EmptyVaultIllustration({ className = 'w-44 h-36' }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 220 170"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={className}
      aria-hidden="true"
    >
      {/* Warm paper backdrop blob */}
      <ellipse cx="110" cy="96" rx="88" ry="60" fill="var(--folio-surface-container)" />
      <ellipse cx="110" cy="144" rx="68" ry="8" fill="var(--folio-outline)" opacity="0.55" />

      {/* Stacked linen folder back */}
      <path
        d="M46 66C46 61.5817 49.5817 58 54 58H86L94 67H160C164.418 67 168 70.5817 168 75V128C168 132.418 164.418 136 160 136H54C49.5817 136 46 132.418 46 128V66Z"
        fill="var(--folio-folder-bg)"
        stroke="var(--folio-outline)"
        strokeWidth="1.75"
      />
      {/* Folder tab accent */}
      <path
        d="M54 58H86L94 67H46V66C46 61.5817 49.5817 58 54 58Z"
        fill="var(--folio-secondary-container)"
        stroke="var(--folio-outline)"
        strokeWidth="1.5"
      />

      {/* Open notebook resting slightly tilted */}
      <g transform="translate(109 86) rotate(-4) translate(-58 -42)">
        {/* Left page */}
        <path
          d="M4 10C4 6.68629 6.68629 4 10 4H54C56.2091 4 58 5.79086 58 8V78C58 75.7909 56.2091 74 54 74H10C6.68629 74 4 71.3137 4 68V10Z"
          fill="var(--folio-surface-lowest)"
          stroke="var(--folio-primary)"
          strokeWidth="1.75"
        />
        {/* Right page */}
        <path
          d="M112 10C112 6.68629 109.314 4 106 4H62C59.7909 4 58 5.79086 58 8V78C58 75.7909 59.7909 74 62 74H106C109.314 74 112 71.3137 112 68V10Z"
          fill="var(--folio-surface-lowest)"
          stroke="var(--folio-primary)"
          strokeWidth="1.75"
        />
        {/* Center binding */}
        <line x1="58" y1="7" x2="58" y2="78" stroke="var(--folio-primary)" strokeWidth="1.75" />
        {/* Bookmark ribbon */}
        <path d="M68 4V26L72 22L76 26V4" fill="var(--folio-secondary)" />
        {/* Left page editorial lines */}
        <line x1="16" y1="20" x2="44" y2="20" stroke="var(--folio-primary)" strokeWidth="2.5" strokeLinecap="round" />
        <line x1="16" y1="31" x2="47" y2="31" stroke="var(--folio-outline)" strokeWidth="2" strokeLinecap="round" />
        <line x1="16" y1="40" x2="43" y2="40" stroke="var(--folio-outline)" strokeWidth="2" strokeLinecap="round" />
        <line x1="16" y1="49" x2="46" y2="49" stroke="var(--folio-outline)" strokeWidth="2" strokeLinecap="round" />
        <line x1="16" y1="58" x2="36" y2="58" stroke="var(--folio-outline)" strokeWidth="2" strokeLinecap="round" />
        {/* Right page gentle lines + bullet */}
        <circle cx="71" cy="40" r="2.2" fill="var(--folio-secondary)" />
        <line x1="78" y1="40" x2="100" y2="40" stroke="var(--folio-outline)" strokeWidth="2" strokeLinecap="round" />
        <circle cx="71" cy="49" r="2.2" fill="var(--folio-primary)" />
        <line x1="78" y1="49" x2="96" y2="49" stroke="var(--folio-outline)" strokeWidth="2" strokeLinecap="round" />
        <line x1="68" y1="59" x2="92" y2="59" stroke="var(--folio-outline)" strokeWidth="2" strokeLinecap="round" />
      </g>

      {/* Fountain pen nib / stylus accent */}
      <g transform="translate(154 34) rotate(28)">
        <rect x="0" y="0" width="8" height="44" rx="4" fill="var(--folio-primary)" />
        <polygon points="0,42 8,42 4,56" fill="var(--folio-secondary)" />
        <circle cx="4" cy="46" r="1.2" fill="var(--folio-surface-lowest)" />
      </g>
    </svg>
  );
}
