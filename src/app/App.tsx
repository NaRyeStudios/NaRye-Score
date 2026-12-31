import { useEffect, useMemo, useState } from "react";
import "./App.css";
import { Transport } from "../engine/transport";

export default function App() {
  const transport = useMemo(() => new Transport(), []);
  const [playing, setPlaying] = useState(false);
  const [bpm, setBpm] = useState(120);
  const [beat, setBeat] = useState(0);

  useEffect(() => {
    return transport.subscribe((state) => {
      setPlaying(state.playing);
      setBpm(state.bpm);
      setBeat(state.beat);
    });
  }, [transport]);

  useEffect(() => {
    return () => transport.dispose();
  }, [transport]);

  const togglePlayback = async () => {
    if (playing) {
      transport.stop();
      return;
    }

    await transport.play();
  };

  const changeBpm = (amount: number) => {
    transport.setBpm(bpm + amount);
  };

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
          <button type="button" aria-label="Reset" onClick={() => transport.stop()}>
            ■
          </button>
          <button
            type="button"
            className="play-button"
            aria-label={playing ? "Pause" : "Play"}
            onClick={togglePlayback}
          >
            {playing ? "❚❚" : "▶"}
          </button>
          <button
            type="button"
            aria-label="Decrease BPM"
            onClick={() => changeBpm(-5)}
          >
            −
          </button>
          <button
            type="button"
            aria-label="Increase BPM"
            onClick={() => changeBpm(5)}
          >
            +
          </button>
        </div>

        <div className="project-status">
          <span>{bpm} BPM</span>
          <span>4/4</span>
          <span>{String(Math.floor(beat / 4) + 1).padStart(2, "0")}:{String(beat % 4 + 1).padStart(2, "0")}</span>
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
            <span>Beat {beat}</span>
          </div>

          <div className="timeline">
            <div className="timeline-empty">
              <strong>{playing ? "Transport is running." : "Your studio is ready."}</strong>
              <span>
                {playing
                  ? "The playback clock is active."
                  : "Press Play to start the transport."}
              </span>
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
