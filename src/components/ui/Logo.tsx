// The brand mark. Colors come from the theme; the static copies in src/app
// (icon.svg, favicon.ico, apple-icon.png) and public/share-image.png must be re-exported by hand.
export function Logo({ className }: { className?: string }) {
  return (
    <svg viewBox="28 28 144 144" className={className} aria-hidden="true">
      <path
        className="fill-accent"
        d="M96 34H154Q166 34 166 46V104Q166 109 162 113L113 162Q104 171 95 162L38 105Q29 96 38 87L87 38Q91 34 96 34Z"
      />
      <circle className="fill-primary" cx="143" cy="57" r="9" />
      <g className="stroke-primary" fill="none" strokeWidth="10" strokeLinecap="round">
        <path d="M71.9 95A27 27 0 0 1 118.7 84.6" />
        <path d="M124.1 109A27 27 0 0 1 77.3 119.4" />
      </g>
      <path
        className="fill-primary"
        d="M127.7 95.4 127.8 77 109.6 92.3ZM68.3 108.6 68.2 127 86.4 111.7Z"
      />
    </svg>
  );
}
