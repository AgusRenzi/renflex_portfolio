// Isotipo de Renflex recortado a las píldoras. tone="light" para fondos
// claros (línea y píldora derecha en negro), "dark" para fondos oscuros.
export function Logo({ tone = 'light', ...props }) {
  const ink = tone === 'dark' ? '#F5F5F7' : '#0E0E0E';
  return (
    <svg viewBox="300 290 480 500" aria-hidden="true" {...props}>
      <rect x="335" y="360" width="150" height="360" rx="75" fill="#30D158" />
      <rect x="530" y="305" width="20" height="470" fill={ink} />
      <rect x="595" y="360" width="150" height="360" rx="75" fill={ink} />
    </svg>
  );
}

export function WhatsAppIcon(props) {
  return (
    <svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true" {...props}>
      <path d="M17.47 14.38c-.3-.15-1.75-.86-2.02-.96-.27-.1-.47-.15-.67.15-.2.3-.77.96-.94 1.16-.17.2-.35.22-.64.07-.3-.15-1.25-.46-2.38-1.47-.88-.79-1.47-1.76-1.65-2.06-.17-.3-.02-.46.13-.6.13-.14.3-.35.45-.52.15-.18.2-.3.3-.5.1-.2.05-.37-.03-.52-.07-.15-.67-1.6-.92-2.2-.24-.58-.49-.5-.67-.5h-.57c-.2 0-.52.07-.79.37-.27.3-1.04 1.02-1.04 2.48 0 1.46 1.07 2.88 1.21 3.07.15.2 2.1 3.2 5.08 4.49.71.3 1.26.49 1.7.63.71.22 1.36.19 1.87.12.57-.09 1.75-.72 2-1.41.25-.7.25-1.29.17-1.41-.07-.13-.27-.2-.57-.35M12.05 21.5h-.01a9.4 9.4 0 0 1-4.8-1.32l-.34-.2-3.57.94.95-3.48-.22-.36a9.4 9.4 0 0 1-1.45-5.02c0-5.2 4.24-9.44 9.45-9.44a9.38 9.38 0 0 1 6.68 2.77 9.38 9.38 0 0 1 2.76 6.68c0 5.2-4.24 9.43-9.45 9.43m8.04-17.47A11.3 11.3 0 0 0 12.05.7C5.78.7.67 5.8.67 12.07c0 2 .52 3.96 1.52 5.69L.57 23.7l6.08-1.6a11.33 11.33 0 0 0 5.4 1.38h.01c6.27 0 11.38-5.1 11.38-11.38 0-3.04-1.18-5.9-3.33-8.04" />
    </svg>
  );
}

export function MenuIcon({ open, ...props }) {
  return (
    <svg viewBox="0 0 24 24" width="24" height="24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true" {...props}>
      {open ? <path d="M6 6l12 12M18 6L6 18" /> : <path d="M4 7h16M4 12h16M4 17h16" />}
    </svg>
  );
}

// Silueta genérica para productos sin foto
export function DeviceIcon({ category, ...props }) {
  const common = { fill: 'none', stroke: 'currentColor', strokeWidth: 1.5, strokeLinecap: 'round', strokeLinejoin: 'round' };
  const shapes = {
    MAC: <path d="M4 5h16v10H4zM2 19h20" />,
    NOTEBOOKS: <path d="M4 5h16v10H4zM2 19h20" />,
    IPAD: <path d="M5 2h14a1 1 0 0 1 1 1v18a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V3a1 1 0 0 1 1-1zM11 19h2" />,
    WATCH: <path d="M8 2h8l1 4H7zM7 18h10l-1 4H8zM6 6h12v12H6z" />,
    AIRPODS: <path d="M7 4a3 3 0 0 1 3 3v6a2 2 0 0 1-4 0V7M17 4a3 3 0 0 0-3 3v6a2 2 0 0 0 4 0V7M8 13v7M16 13v7" />,
    CONSOLAS: <path d="M6 8h12a4 4 0 0 1 4 4v2a3 3 0 0 1-5.4 1.8L15 14H9l-1.6 1.8A3 3 0 0 1 2 14v-2a4 4 0 0 1 4-4zM7 11v3M5.5 12.5h3M16 12h.01M18 13h.01" />,
    ACCESORIOS: <path d="M9 2v5M15 2v5M7 7h10v5a5 5 0 0 1-10 0zM12 17v5" />,
  };
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true" {...common} {...props}>
      {shapes[category] ?? <path d="M8 2h8a2 2 0 0 1 2 2v16a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2zM11 18h2" />}
    </svg>
  );
}
