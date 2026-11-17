/** Centered card for public auth screens (auth-layout / auth-panel from layout.scss). */
export function AuthPanel({ title, description, children }) {
  return (
    <main id="main-content" className="auth-layout">
      <section className="auth-panel card stack" aria-labelledby="auth-title">
        <span className="brand">
          <span className="brand-mark" aria-hidden="true">M</span>
          <span>MND Admin</span>
        </span>
        <div className="stack">
          <h1 id="auth-title">{title}</h1>
          {description && <p className="text-muted">{description}</p>}
        </div>
        {children}
      </section>
    </main>
  );
}
