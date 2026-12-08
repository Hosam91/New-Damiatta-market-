const base = { width: 20, height: 20, viewBox: "0 0 24 24", "aria-hidden": true } as const;

export const WhatsappIcon = () => (
  <svg {...base} fill="none" stroke="currentColor" strokeWidth="2" strokeLinejoin="round">
    <path d="M3 21l1.7-4.6A9 9 0 1 1 8 19.5L3 21z" />
    <path d="M9 8.5c0 3.600 2.900 6.500 6.500 6.500l1-1.500-2.200-1.100-.8.9c-1.200-.5-2.200-1.500-2.700-2.700l.9-.8L10.600 7.600 9 8.500z" />
  </svg>
);

export const MegaphoneIcon = () => (
  <svg {...base} fill="none" stroke="currentColor" strokeWidth="2" strokeLinejoin="round">
    <path d="M3 10v4h3l10 5V5L6 10H3z" />
    <path d="M7 14l1.500 6H11l-1-5M19 9v6" />
  </svg>
);

export const PhoneIcon = () => (
  <svg {...base} fill="none" stroke="currentColor" strokeWidth="2" strokeLinejoin="round">
    <path d="M6 3h3l2 5-2.500 1.500a12 12 0 0 0 6 6L16 13l5 2v3a3 3 0 0 1-3 3A15 15 0 0 1 3 6a3 3 0 0 1 3-3z" />
  </svg>
);

export const FacebookIcon = () => (
  <svg {...base} fill="currentColor">
    <path d="M13.500 22v-8h2.700l.4-3.200h-3.100V8.800c0-.9.3-1.600 1.600-1.600h1.700V4.300c-.3 0-1.300-.1-2.500-.1-2.400 0-4.100 1.500-4.100 4.200v2.400H7.500V14h2.700v8h3.300z" />
  </svg>
);
