import "./App.css";

export default function App() {
  return (
    <main className="narye-app">
      <header className="topbar">
        <div className="brand">
          <span className="brand-mark">N</span>
          <div>
            <h1>NaRye Score</h1>
            <span>Music Creation Studio</span>
          </div>
        </div>

        <div className="transport">
          <button type="button" aria-label="Previous">◀◀</button>
          <button type="button" className="play-button" aria-label="Play">▶</button>
          <button type="button" aria-label="Stop">■</button>
          <button type="button" aria-label="Record">●</button>
        </div>

        <div className="project-status">
          <span>120 BPM</span>
          <span>4/4</span>
          <span>00:00:00</span>
        </div>
      </header>

      <section className="workspace">
        <aside className="sidebar">
          <div className="panel-heading">TRACKS</div>

          <button type="button" className="add-track">
            + Add Track
          </button>

          <div className="track-placeholder">
            <strong>Track 1</strong>
            <span>Audio / Instrument</span>
          </div>
        </aside>

        <section className="main-workspace">
          <div className="timeline-header">
            <span>ARRANGEMENT</span>
            <span>1 — 2 — 3 — 4</span>
          </div>

          <div className="timeline">
            <div className="timeline-empty">
              <strong>Your studio is ready.</strong>
              <span>Add a track to begin creating.</span>
            </div>
          </div>

          <div className="lower-panel">
            <div className="panel-card">
              <span className="panel-label">PIANO ROLL</span>
              <span>MIDI editor coming next</span>
            </div>

            <div className="panel-card">
              <span className="panel-label">MIXER</span>
              <span>Channel controls coming next</span>
            </div>

            <div className="panel-card">
              <span className="panel-label">DRUMS</span>
              <span>Step sequencer coming next</span>
            </div>
          </div>
        </section>
      </section>
    </main>
  );
}
