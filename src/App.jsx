function App() {
  return (
    <main className="page">
      <header className="topbar">
        <a className="brand" href="/" aria-label="MND Admin home">
          <span className="brand-mark" aria-hidden="true">M</span>
          <span>MND <span className="brand-light">ADMIN</span></span>
        </a>
        <span className="status"><span className="status-dot" />System ready</span>
      </header>

      <section className="welcome" aria-labelledby="welcome-title">
        <p className="eyebrow">YOUR WORKSPACE</p>
        <h1 id="welcome-title">A fresh start.</h1>
        <p className="description">
          Your React app is up and running. This is a clean place to start
          building your store administration experience.
        </p>
        <div className="welcome-footer">
          <span className="footer-line" />
          <span>Built with React</span>
          <span className="footer-line" />
        </div>
      </section>

      <footer className="page-footer">
        <span>MND ADMIN</span>
        <span>WORKSPACE · 2026</span>
      </footer>
    </main>
  );
}

export default App;