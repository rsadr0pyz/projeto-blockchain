// LOGO
export function Logo() {
  return (
    <a className="logo" href={window.location.pathname}>
      <svg width="20" height="20" viewBox="0 0 20 20" fill="none" aria-hidden="true">
        <ellipse cx="10" cy="10" rx="6.5" ry="8.5" transform="rotate(30 10 10)" stroke="currentColor" strokeWidth="1.6" />
        <path d="M6 15.5C9 12.5 11 7.5 14 4.5" stroke="currentColor" strokeWidth="1.6" />
      </svg>
      Rastro
    </a>
  )
}
