function App() {
  return (
    <>
      <a className="skip-link" href="#main-content">Skip to main content</a>

      <header className="app-header">
        <a className="brand" href="/" aria-label="MND Admin home">
          <span className="brand-mark" aria-hidden="true">M</span>
          <span>MND Admin</span>
        </a>
        <span className="badge badge--success">System ready</span>
      </header>

      <main id="main-content" className="page-content">
        <div className="page-header">
          <div>
            <p className="eyebrow">Your workspace</p>
            <h1>A fresh start.</h1>
          </div>
        </div>

        <section className="card" aria-labelledby="welcome-title">
          <h2 id="welcome-title">Welcome</h2>
          <p className="text-muted">
            Your React app is up and running. This is a clean place to start
            building your store administration experience.
          </p>
        </section>
      </main>
    </>
  );
}

export default App;
