import { useEffect, useMemo, useState } from "react";
import "./App.css";
import { Transport } from "../engine/transport";
import { BasicSynth } from "../instruments/basic-synth";
import {
  createPianoRollNote,
  PIANO_ROLL_NOTES,
  type PianoRollNote,
} from "../piano-roll/piano-roll";

const PIANO_KEYS = [
  { note: "C4", label: "C" },
  { note: "C#4", label: "C#" },
  { note: "D4", label: "D" },
  { note: "D#4", label: "D#" },
  { note: "E4", label: "E" },
  { note: "F4", label: "F" },
  { note: "F#4", label: "F#" },
  { note: "G4", label: "G" },
  { note: "G#4", label: "G#" },
  { note: "A4", label: "A" },
  { note: "A#4", label: "A#" },
  { note: "B4", label: "B" },
  { note: "C5", label: "C" },
];

const GRID_BEATS = 16;

export default function App() {
  const transport = useMemo(() => new Transport(), []);
  const synth = useMemo(() => new BasicSynth(), []);
  const [playing, setPlaying] = useState(false);
  const [bpm, setBpm] = useState(120);
  const [beat, setBeat] = useState(0);
  const [activeNote, setActiveNote] = useState<string | null>(null);
  const [selectedNote, setSelectedNote] = useState<string>("C4");
  const [notes, setNotes] = useState<PianoRollNote[]>([]);\n\n  useEffect(() => {\n    if (!playing) {\n      synth.stopAll();\n      return;\n    }\n\n    const notesAtBeat = notes.filter((note) => note.startBeat === beat);\n    const timers = notesAtBeat.map((note) => {\n      void synth.noteOn(note.note);\n      return window.setTimeout(() => {\n        synth.noteOff(note.note);\n      }, (60_000 / bpm) / 4 * note.durationBeats);\n    });\n\n    return () => {\n      for (const timer of timers) {\n        window.clearTimeout(timer);\n      }\n    };\n  }, [beat, bpm, notes, playing, synth]);

  useEffect(() => {
    return transport.subscribe((state) => {
      setPlaying(state.playing);
      setBpm(state.bpm);
      setBeat(state.beat);
    });
  }, [transport]);

  useEffect(() => {
    return () => {
      transport.dispose();
      synth.stopAll();
    };
  }, [transport, synth]);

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

  const playNote = async (note: string) => {
    setActiveNote(note);
    await synth.noteOn(note);
  };

  const releaseNote = (note: string) => {
    synth.noteOff(note);
    setActiveNote((current) => (current === note ? null : current));
  };

  const addPianoRollNote = (note: string, startBeat: number) => {
    setNotes((current) => [
      ...current,
      createPianoRollNote(note, startBeat),
    ]);
    setSelectedNote(note);
  };

  const removePianoRollNote = (id: string) => {
    setNotes((current) => current.filter((note) => note.id !== id));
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
          <button type="button" aria-label="Decrease BPM" onClick={() => changeBpm(-5)}>
            −
          </button>
          <button type="button" aria-label="Increase BPM" onClick={() => changeBpm(5)}>
            +
          </button>
        </div>

        <div className="project-status">
          <span>{bpm} BPM</span>
          <span>4/4</span>
          <span>
            {String(Math.floor(beat / 4) + 1).padStart(2, "0")}:
            {String((beat % 4) + 1).padStart(2, "0")}
          </span>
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
            <span>Basic Synth</span>
          </div>
        </aside>

        <section className="main-workspace">
          <div className="timeline-header">
            <span>ARRANGEMENT</span>
            <span>Beat {beat + 1} / 16</span>
          </div>

          <div className="timeline">
            <div className="timeline-empty">
              <strong>{playing ? "Transport is running." : "Your studio is ready."}</strong>
              <span>
                {playing
                  ? "The playback clock is active."
                  : "Add notes in the Piano Roll below."}
              </span>
            </div>
          </div>

          <section className="piano-roll-panel">
            <div className="instrument-heading">
              <div>
                <span className="panel-label">PIANO ROLL</span>
                <strong>Basic Synth MIDI Editor</strong>
              </div>
              <span>{notes.length} note{notes.length === 1 ? "" : "s"}</span>
            </div>

            <div className="piano-roll">
              <div className="piano-roll-labels">
                {PIANO_ROLL_NOTES.map((note) => (
                  <button
                    key={note}
                    type="button"
                    className={selectedNote === note ? "roll-note-label selected" : "roll-note-label"}
                    onClick={() => setSelectedNote(note)}
                  >
                    {note}
                  </button>
                ))}
              </div>

              <div className="piano-roll-grid">
                {PIANO_ROLL_NOTES.map((note) => (
                  <div className="roll-row" key={note}>
                    {Array.from({ length: GRID_BEATS }, (_, index) => {
                      const existing = notes.find(
                        (item) =>
                          item.note === note && item.startBeat === index,
                      );

                      return (
                        <button
                          key={index}
                          type="button"
                          className={existing ? "roll-cell filled" : "roll-cell"}
                          aria-label={existing ? `Remove ${note} at beat ${index + 1}` : `Add ${note} at beat ${index + 1}`}
                          onClick={() => {
                            if (existing) {
                              removePianoRollNote(existing.id);
                            } else {
                              addPianoRollNote(note, index);
                            }
                          }}
                        >
                          {existing ? "•" : ""}
                        </button>
                      );
                    })}
                  </div>
                ))}
              </div>
            </div>
          </section>

          <section className="instrument-panel">
            <div className="instrument-heading">
              <div>
                <span className="panel-label">INSTRUMENT</span>
                <strong>NaRye Basic Synth</strong>
              </div>
              <span>{activeNote ?? "Ready"}</span>
            </div>

            <div className="piano">
              {PIANO_KEYS.map(({ note, label }) => (
                <button
                  key={note}
                  type="button"
                  className={activeNote === note ? "piano-key active" : "piano-key"}
                  onPointerDown={(event) => {
                    event.currentTarget.setPointerCapture(event.pointerId);
                    void playNote(note);
                  }}
                  onPointerUp={() => releaseNote(note)}
                  onPointerCancel={() => releaseNote(note)}
                  onPointerLeave={() => releaseNote(note)}
                >
                  <span>{label}</span>
                </button>
              ))}
            </div>
          </section>

          <div className="lower-panel">
            <div className="panel-card">
              <span className="panel-label">MIXER</span>
              <span>Channel controls coming next</span>
            </div>

            <div className="panel-card">
              <span className="panel-label">DRUMS</span>
              <span>Step sequencer coming next</span>
            </div>

            <div className="panel-card">
              <span className="panel-label">PROJECT</span>
              <span>{notes.length} MIDI notes in memory</span>
            </div>
          </div>
        </section>
      </section>
    </main>
  );
}
