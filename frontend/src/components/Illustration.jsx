// Illustration.jsx - a simple colourful "calendar + checklist" drawing made with SVG shapes.
export default function Illustration({ size = 240 }) {
  return (
    <svg width={size} height={size} viewBox="0 0 240 240" fill="none" aria-hidden="true">
      <defs>
        <linearGradient id="ill-card" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#FFFFFF" />
          <stop offset="1" stopColor="#F8DDF5" />
        </linearGradient>
        <linearGradient id="ill-head" x1="0" y1="0" x2="1" y2="0">
          <stop offset="0" stopColor="#7729E8" />
          <stop offset="1" stopColor="#D936B5" />
        </linearGradient>
      </defs>
      <circle cx="120" cy="120" r="100" fill="#FFFFFF" opacity="0.18" />
      <circle cx="190" cy="50" r="22" fill="#FFB65C" />
      <circle cx="45" cy="185" r="14" fill="#FFE5CF" />
      <rect x="48" y="52" width="140" height="150" rx="22" fill="url(#ill-card)" />
      <path d="M48 74a22 22 0 0 1 22-22h96a22 22 0 0 1 22 22v14H48z" fill="url(#ill-head)" />
      <rect x="78" y="40" width="10" height="26" rx="5" fill="#211438" />
      <rect x="148" y="40" width="10" height="26" rx="5" fill="#211438" />
      <circle cx="75" cy="115" r="9" fill="#21B981" />
      <path d="m70.5 115 3.2 3.2 6-6.4" stroke="#fff" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" />
      <rect x="93" y="110" width="70" height="10" rx="5" fill="#E7D2F9" />
      <circle cx="75" cy="143" r="9" fill="#21B981" />
      <path d="m70.5 143 3.2 3.2 6-6.4" stroke="#fff" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" />
      <rect x="93" y="138" width="52" height="10" rx="5" fill="#E7D2F9" />
      <circle cx="75" cy="171" r="9" fill="#FFB65C" />
      <rect x="93" y="166" width="62" height="10" rx="5" fill="#FFE5CF" />
      <circle cx="196" cy="168" r="30" fill="#211438" />
      <circle cx="196" cy="168" r="24" fill="#fff" />
      <path d="M196 152v17l11 7" stroke="#7729E8" strokeWidth="4" strokeLinecap="round" strokeLinejoin="round" />
      <path d="m214 100 4 9 9 4-9 4-4 9-4-9-9-4 9-4z" fill="#FFE5CF" />
    </svg>
  );
}
