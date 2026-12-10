export function Mark({ size = 22 }: { size?: number }) {
  return (
    <svg viewBox="0 0 24 24" width={size} height={size} fill="none" aria-hidden="true">
      <path d="M4 6h16" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" />
      <path d="M12 6v9" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" />
      <circle cx="12" cy="19" r="2.7" fill="currentColor" />
    </svg>
  );
}
