import { useEffect, useMemo, useRef, useState } from "react";
import "./App.css";
import { Transport } from "../engine/transport";
import { getAudioContext } from "../audio/audio-context";
import { BasicSynth } from "../instruments/basic-synth";
import { Mixer, type MixerChannelState } from "../mixer/mixer";
import { createDefaultPattern, DrumMachine, type DrumPattern, type DrumVoice } from "../drums/drum-machine";
import { createPianoRollNote, PIANO_ROLL_NOTES, type PianoRollNote } from "../piano-roll/piano-roll";
import { AudioRecorder } from "../recording/audio-recorder";
import { blobToDataUrl, dataUrlToBlob, loadAudioTake, saveAudioTake, loadProject, saveProject, type ExportedProject, type SavedProject } from "../project/project-store";

const PIANO_KEYS = [
  "C4","C#4","D4","D#4","E4","F4","F#4","G4","G#4","A4","A#4","B4","C5",
];
const GRID_BEATS = 16;
const BEAT_WIDTH = 52;

type Track = {
  id: string;
  name: string;
  type: "instrument" | "drums" | "audio";
  mixerChannelId: string;
};

type ArrangementClip = {
  id: string;
  name: string;
  startBeat: number;
  lengthBeats: number;
  kind: "section" | "audio";
  trackId: string;
  audioUrl?: string;
};

export default function App() {
  const transport = useMemo(() => new Transport(), []);
  const mixer = useMemo(() => new Mixer(), []);
  const synth = useMemo(() => new BasicSynth(), []);
  const drums = useMemo(() => new DrumMachine(), []);
  const recorder = useMemo(() => new AudioRecorder(), []);

  const [playing, setPlaying] = useState(false);
  const [bpm, setBpm] = useState(120);
  const [beat, setBeat] = useState(0);
  const [activeNote, setActiveNote] = useState<string | null>(null);
  const [selectedNote, setSelectedNote] = useState("C4");
  const [notes, setNotes] = useState<PianoRollNote[]>([]);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [tracks, setTracks] = useState<Track[]>([
    { id: "synth-1", name: "Synth 1", type: "instrument", mixerChannelId: "synth-1" },
    { id: "drums-1", name: "Drums", type: "drums", mixerChannelId: "drums-1" },
    { id: "vocal-1", name: "Vocal 1", type: "audio", mixerChannelId: "vocal-1" },
  ]);
  const [clips, setClips] = useState<ArrangementClip[]>([]);
  const [mixerChannels, setMixerChannels] = useState<MixerChannelState[]>([]);
  const [masterVolume, setMasterVolume] = useState(0.85);
  const [drumPattern, setDrumPattern] = useState<DrumPattern>(() => createDefaultPattern());
  const [recording, setRecording] = useState<"idle" | "recording" | "recorded">("idle");
  const [recordingUrl, setRecordingUrl] = useState<string | null>(null);
  const [recordingError, setRecordingError] = useState<string | null>(null);
  const [recordingClipId, setRecordingClipId] = useState<string | null>(null);
  const [projectName, setProjectName] = useState("NaRye Score Project");
  const [projectMessage, setProjectMessage] = useState("Not saved");
  const audioClipDragRef = useRef<{ id: string; mode: "move" | "resize"; startX: number; startBeat: number; startLength: number } | null>(null);
  const importInputRef = useRef<HTMLInputElement | null>(null);
  const audioElementsRef = useRef<Map<string, HTMLAudioElement>>(new Map());
  const audioSourcesRef = useRef<Map<string, MediaElementAudioSourceNode>>(new Map());

  const dragRef = useRef<{
    id: string;
    mode: "move" | "resize";
    startX: number;
    startY: number;
    startBeat: number;
    startRow: number;
    startDuration: number;
  } | null>(null);

  useEffect(() => {
    tracks.forEach((track) => mixer.addChannel(track.mixerChannelId, track.name));
    mixer.addChannel("synth-1", "Synth");
    mixer.addChannel("drums-1", "Drums");
    synth.setOutput(mixer.getChannelInput("synth-1"));
    drums.setOutput(mixer.getChannelInput("drums-1"));

    return mixer.subscribe((states, master) => {
      setMixerChannels(states);
      setMasterVolume(master);
    });
  }, [drums, mixer, synth, tracks]);

  useEffect(() => {
    return transport.subscribe((state) => {
      setPlaying(state.playing);
      setBpm(state.bpm);
      setBeat(state.beat);
    });
  }, [transport]);

  useEffect(() => {
    if (!playing) {
      synth.stopAll();
      audioElementsRef.current.forEach((audio) => {
        audio.pause();
        audio.currentTime = 0;
      });
      return;
    }

    const notesAtBeat = notes.filter((note) => note.startBeat === beat);
    const timers = notesAtBeat.map((note) => {
      void synth.noteOn(note.note);
      return window.setTimeout(
        () => synth.noteOff(note.note),
        (60_000 / bpm) / 4 * note.durationBeats,
      );
    });

    void drums.triggerPattern(drumPattern, beat);

    const secondsPerBeat = 60_000 / bpm / 4;
    const currentAudioClips = clips.filter((clip) => clip.kind === "audio" && clip.audioUrl);
    currentAudioClips.forEach((clip) => {
      const audio = audioElementsRef.current.get(clip.id);
      if (!audio) return;
      const inside = beat >= clip.startBeat && beat < clip.startBeat + clip.lengthBeats;
      if (inside) {
        const expectedTime = Math.max(0, (beat - clip.startBeat) * secondsPerBeat / 1000);
        if (audio.paused || Math.abs(audio.currentTime - expectedTime) > 0.35) {
          audio.currentTime = expectedTime;
        }
        void audio.play().catch(() => undefined);
      } else {
        audio.pause();
        audio.currentTime = 0;
      }
    });

    return () => timers.forEach((timer) => window.clearTimeout(timer));
  }, [beat, bpm, drumPattern, notes, playing, synth, drums, clips]);

  useEffect(() => {
    return () => {
      transport.dispose();
      synth.stopAll();
      mixer.dispose();
      recorder.dispose();
      audioSourcesRef.current.forEach((source) => source.disconnect());
      audioSourcesRef.current.clear();
      audioElementsRef.current.clear();
    };
  }, [transport, synth, mixer]);

  const buildProject = (): SavedProject => ({
    version: 1,
    name: projectName,
    bpm,
    notes,
    tracks,
    clips: clips.map((clip) => ({
      id: clip.id,
      name: clip.name,
      startBeat: clip.startBeat,
      lengthBeats: clip.lengthBeats,
      kind: clip.kind,
      trackId: clip.trackId,
      ...(clip.kind === "audio" ? { audioKey: clip.id } : {}),
    })),
    drumPattern,
    mixer: { channels: mixerChannels, masterVolume },
  });

  const saveCurrentProject = async () => {
    const project = buildProject();
    for (const clip of clips.filter((item) => item.kind === "audio" && item.audioUrl)) {
      try {
        const response = await fetch(clip.audioUrl!);
        await saveAudioTake(clip.id, await response.blob());
      } catch {
        // Keep project metadata saveable if a previous audio blob is unavailable.
      }
    }
    saveProject(project);
    setProjectMessage("Saved in this browser");
  };

  const applyProject = async (saved: SavedProject, message: string) => {
    setProjectName(saved.name);
    setBpm(saved.bpm);
    transport.setBpm(saved.bpm);
    setNotes(saved.notes as PianoRollNote[]);
    setDrumPattern(saved.drumPattern as DrumPattern);
    setTracks(saved.tracks ?? tracks);
    setMasterVolume(saved.mixer.masterVolume);

    for (const channel of saved.mixer.channels) {
      mixer.addChannel(channel.id, channel.name);
      mixer.setVolume(channel.id, channel.volume);
      mixer.setPan(channel.id, channel.pan);
      mixer.setMuted(channel.id, channel.muted);
      mixer.setSolo(channel.id, channel.solo);
      mixer.setFilterFrequency(channel.id, channel.effects.filterFrequency);
      mixer.setDelayMix(channel.id, channel.effects.delayMix);
      mixer.setReverbMix(channel.id, channel.effects.reverbMix);
    }

    const restored = await Promise.all(saved.clips.map(async (clip) => ({
      ...clip,
      trackId: clip.trackId ?? (clip.kind === "audio" ? "vocal-1" : "synth-1"),
      audioUrl: clip.kind === "audio" && clip.audioKey ? await loadAudioTake(clip.audioKey) : undefined,
    })));

    setClips(restored);
    const vocal = restored.find((clip) => clip.kind === "audio");
    setRecordingClipId(vocal?.id ?? null);
    setRecordingUrl(vocal?.audioUrl ?? null);
    setRecording(vocal?.audioUrl ? "recorded" : "idle");
    setProjectMessage(message);
  };

  const loadSavedProject = async () => {
    const saved = loadProject();
    if (!saved) {
      setProjectMessage("No saved project found");
      return;
    }
    await applyProject(saved, "Loaded from this browser");
  };

  const exportProject = async () => {
    const project = buildProject();
    const audio = [];

    for (const clip of clips.filter((item) => item.kind === "audio" && item.audioUrl)) {
      const response = await fetch(clip.audioUrl!);
      const blob = await response.blob();
      audio.push({
        key: clip.id,
        mimeType: blob.type || "audio/webm",
        dataUrl: await blobToDataUrl(blob),
      });
    }

    const bundle: ExportedProject = { ...project, audio };
    const blob = new Blob([JSON.stringify(bundle)], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = (projectName || "narye-score-project").replace(/[^a-z0-9-_]+/gi, "-") + ".naryescore.json";
    link.click();
    URL.revokeObjectURL(url);
    setProjectMessage("Project exported");
  };

  const importProject = async (file: File) => {
    try {
      const bundle = JSON.parse(await file.text()) as ExportedProject;
      if (bundle.version !== 1 || !bundle.name || !Array.isArray(bundle.clips) || !Array.isArray(bundle.tracks ?? [])) {
        throw new Error("This is not a valid NaRye Score project.");
      }

      for (const item of bundle.audio ?? []) {
        await saveAudioTake(item.key, await dataUrlToBlob(item.dataUrl, item.mimeType));
      }

      const saved: SavedProject = {
        version: 1,
        name: bundle.name,
        bpm: bundle.bpm,
        notes: bundle.notes,
        tracks: bundle.tracks,
        clips: bundle.clips,
        drumPattern: bundle.drumPattern,
        mixer: bundle.mixer,
      };

      saveProject(saved);
      await applyProject(saved, "Project imported");
    } catch (error) {
      setProjectMessage(error instanceof Error ? error.message : "Import failed");
    }
  };

  const registerAudioElement = (clip: ArrangementClip, element: HTMLAudioElement | null) => {
    if (!element) {
      audioElementsRef.current.delete(clip.id);
      return;
    }

    audioElementsRef.current.set(clip.id, element);

    if (!audioSourcesRef.current.has(clip.id)) {
      const source = getAudioContext().createMediaElementSource(element);
      source.connect(mixer.getChannelInput(clip.trackId));
      audioSourcesRef.current.set(clip.id, source);
    }
  };

  const toggleRecording = async () => {
    setRecordingError(null);

    if (recording === "recording") {
      try {
        const take = await recorder.stop();
        const url = take.url;
        const audioKey = crypto.randomUUID();
        await saveAudioTake(audioKey, take.blob);
        setRecordingUrl(url);
        setRecording("recorded");
        const clipId = crypto.randomUUID();
        setRecordingClipId(clipId);
        setClips((current) => [...current, { id: clipId, name: "Vocal Take 1", startBeat: 0, lengthBeats: 4, kind: "audio", trackId: "vocal-1", audioUrl: url }]);
      } catch (error) {
        setRecordingError(error instanceof Error ? error.message : "Recording failed.");
        setRecording("idle");
      }
      return;
    }

    try {
      setRecordingUrl(null);
      await recorder.start();
      setRecording("recording");
    } catch (error) {
      setRecordingError("Microphone access was denied or is unavailable.");
      setRecording("idle");
    }
  };

  const togglePlayback = async () => {
    if (playing) transport.stop();
    else await transport.play();
  };

  const changeBpm = (amount: number) => transport.setBpm(bpm + amount);

  const playNote = async (note: string) => {
    setActiveNote(note);
    await synth.noteOn(note);
  };

  const releaseNote = (note: string) => {
    synth.noteOff(note);
    setActiveNote((current) => current === note ? null : current);
  };

  const addPianoRollNote = (note: string, startBeat: number) => {
    if (notes.some((item) => item.note === note && item.startBeat === startBeat)) return;
    const newNote = createPianoRollNote(note, startBeat);
    setNotes((current) => [...current, newNote]);
    setSelectedId(newNote.id);
    setSelectedNote(note);
  };

  const removePianoRollNote = (id: string) => {
    setNotes((current) => current.filter((note) => note.id !== id));
    setSelectedId((current) => current === id ? null : current);
  };

  const updateNote = (id: string, changes: Partial<PianoRollNote>) => {
    setNotes((current) => current.map((note) => note.id === id ? { ...note, ...changes } : note));
  };

  const beginNoteDrag = (
    event: React.PointerEvent<HTMLDivElement>,
    note: PianoRollNote,
    mode: "move" | "resize",
  ) => {
    event.stopPropagation();
    event.currentTarget.setPointerCapture(event.pointerId);
    setSelectedId(note.id);
    setSelectedNote(note.note);
    dragRef.current = {
      id: note.id,
      mode,
      startX: event.clientX,
      startY: event.clientY,
      startBeat: note.startBeat,
      startRow: PIANO_ROLL_NOTES.indexOf(note.note as (typeof PIANO_ROLL_NOTES)[number]),
      startDuration: note.durationBeats,
    };
  };

  const continueNoteDrag = (event: React.PointerEvent<HTMLDivElement>) => {
    const drag = dragRef.current;
    if (!drag) return;
    const deltaBeats = Math.round((event.clientX - drag.startX) / BEAT_WIDTH);
    const deltaRows = Math.round((event.clientY - drag.startY) / 28);

    if (drag.mode === "move") {
      const nextBeat = Math.max(0, Math.min(GRID_BEATS - 1, drag.startBeat + deltaBeats));
      const nextRow = Math.max(0, Math.min(PIANO_ROLL_NOTES.length - 1, drag.startRow + deltaRows));
      const nextNote = PIANO_ROLL_NOTES[nextRow];
      updateNote(drag.id, { startBeat: nextBeat, note: nextNote });
      setSelectedNote(nextNote);
    } else {
      const nextDuration = Math.max(1, Math.min(GRID_BEATS - drag.startBeat, drag.startDuration + deltaBeats));
      updateNote(drag.id, { durationBeats: nextDuration });
    }
  };

  const selected = notes.find((note) => note.id === selectedId) ?? null;

  const addTrack = () => {
    const number = tracks.length + 1;
    const id = `audio-${number}`;
    const track: Track = { id, name: `Audio ${number}`, type: "audio", mixerChannelId: id };
    setTracks((current) => [...current, track]);
    mixer.addChannel(id, track.name);
  };

  const addArrangementClip = () => {
    const startBeat = Math.min((clips.length * 4), GRID_BEATS - 4);
    const targetTrack = tracks.find((track) => track.type === "instrument") ?? tracks[0];
    setClips((current) => [...current, {
      id: crypto.randomUUID(),
      name: "Section " + (current.length + 1),
      startBeat,
      lengthBeats: 4,
      kind: "section",
      trackId: targetTrack.id,
    }]);
  };

  const removeArrangementClip = (id: string) => {
    setClips((current) => current.filter((clip) => clip.id !== id));
  };
  const beginAudioClipDrag = (event: React.PointerEvent<HTMLDivElement>, clip: ArrangementClip, mode: "move" | "resize") => {
    event.stopPropagation();
    event.currentTarget.setPointerCapture(event.pointerId);
    audioClipDragRef.current = {
      id: clip.id,
      mode,
      startX: event.clientX,
      startBeat: clip.startBeat,
      startLength: clip.lengthBeats,
    };
  };

  const continueAudioClipDrag = (event: React.PointerEvent<HTMLDivElement>) => {
    const drag = audioClipDragRef.current;
    if (!drag) return;
    const deltaBeats = Math.round((event.clientX - drag.startX) / BEAT_WIDTH);

    setClips((current) => current.map((clip) => {
      if (clip.id !== drag.id) return clip;
      if (drag.mode === "move") {
        return { ...clip, startBeat: Math.max(0, Math.min(GRID_BEATS - clip.lengthBeats, drag.startBeat + deltaBeats)) };
      }
      return { ...clip, lengthBeats: Math.max(1, Math.min(GRID_BEATS - clip.startBeat, drag.startLength + deltaBeats)) };
    }));
  };


  return (
    <main className="narye-app">
      <header className="topbar">
        <div className="brand">
          <span className="brand-mark">N</span>
          <div><h1>NaRye Score</h1><span>Music Creation Studio</span></div>
        </div>

        <div className="transport">
          <button type="button" onClick={() => transport.stop()} aria-label="Stop">■</button>
          <button type="button" className="play-button" onClick={togglePlayback} aria-label={playing ? "Pause" : "Play"}>
            {playing ? "❚❚" : "▶"}
          </button>
          <button type="button" onClick={() => changeBpm(-5)} aria-label="Decrease BPM">−</button>
          <button type="button" onClick={() => changeBpm(5)} aria-label="Increase BPM">+</button>
        </div>

        <div className="project-controls">
          <input aria-label="Project name" value={projectName} onChange={(e) => setProjectName(e.target.value)} />
          <button type="button" onClick={() => void saveCurrentProject()}>Save</button>
          <button type="button" onClick={() => void loadSavedProject()}>Load</button>
          <button type="button" onClick={() => void exportProject()}>Export</button>
          <button type="button" onClick={() => importInputRef.current?.click()}>Import</button>
          <input ref={importInputRef} className="project-import-input" type="file" accept=".naryescore.json,application/json" onChange={(e) => { const file = e.target.files?.[0]; if (file) void importProject(file); e.currentTarget.value = ""; }} />
          <span>{projectMessage}</span>
        </div>

        <div className="project-status">
          <span>{bpm} BPM</span><span>4/4</span>
          <span>{String(Math.floor(beat / 4) + 1).padStart(2, "0")}:{String((beat % 4) + 1).padStart(2, "0")}</span>
        </div>
      </header>

      <section className="workspace">
        <aside className="sidebar">
          <div className="panel-heading">TRACKS</div>
          <button type="button" className="add-track" onClick={addTrack}>+ Add Track</button>
          <div className="track-list">
            {tracks.map((track) => (
              <div className="track-row" key={track.id}>
                <strong>{track.name}</strong>
                <span>{track.type === "instrument" ? "Instrument" : track.type === "drums" ? "Drums" : "Audio"}</span>
              </div>
            ))}
          </div>
        </aside>

        <section className="main-workspace">
          <div className="timeline-header"><span>ARRANGEMENT</span><span>Step {beat + 1} / 16</span></div>

          <div className="timeline">
            <div className="timeline-ruler">
              {Array.from({ length: GRID_BEATS }, (_, index) => <span key={index}>{index + 1}</span>)}
            </div>
            <div className="timeline-track" style={{ height: Math.max(250, tracks.length * 88) }}>
              <div className="timeline-playhead" style={{ left: beat * BEAT_WIDTH }} />
              {tracks.map((track, index) => (
                <div
                  key={track.id}
                  className="timeline-track-row"
                  style={{ top: index * 88, height: 88 }}
                >
                  <span>{track.name}</span>
                </div>
              ))}
              <button type="button" className="timeline-add" onClick={addArrangementClip}>+ Section</button>
              {clips.map((clip) => (
                <div
                  key={clip.id}
                  className={clip.kind === "audio" ? "arrangement-clip audio-clip" : "arrangement-clip"}
                  style={{
                    left: clip.startBeat * BEAT_WIDTH + 4,
                    width: clip.lengthBeats * BEAT_WIDTH - 8,
                    top: Math.max(8, tracks.findIndex((track) => track.id === clip.trackId) * 88 + 8),
                  }}
                  onPointerDown={(event) => beginAudioClipDrag(event, clip, "move")}
                  onPointerMove={continueAudioClipDrag}
                  onPointerUp={() => { audioClipDragRef.current = null; }}
                  onPointerCancel={() => { audioClipDragRef.current = null; }}
                  onDoubleClick={() => removeArrangementClip(clip.id)}
                  title={clip.kind === "audio" ? "Drag to move • drag handle to resize • double-click to remove" : "Double-click to remove"}
                >
                  <strong>{clip.name}</strong>
                  <span>{clip.kind === "audio" ? "Recorded audio" : "Double-click to remove"}</span>
                  {clip.audioUrl && (
                    <audio
                      ref={(element) => registerAudioElement(clip, element)}
                      className="timeline-audio"
                      controls
                      src={clip.audioUrl}
                      preload="auto"
                    />
                  )}
                  {clip.kind === "audio" && (
                    <button
                      type="button"
                      className="clip-resize-handle"
                      aria-label="Resize recorded audio clip"
                      onPointerDown={(event) => beginAudioClipDrag(event, clip, "resize")}
                      onPointerMove={continueAudioClipDrag}
                      onPointerUp={() => { audioClipDragRef.current = null; }}
                      onPointerCancel={() => { audioClipDragRef.current = null; }}
                    />
                  )}
                </div>
              ))}
              {!clips.length && (
                <div className="timeline-empty">
                  <strong>{playing ? "Transport is running." : "Your studio is ready."}</strong>
                  <span>Add arrangement sections or edit MIDI below.</span>
                </div>
              )}
            </div>
          </div>

          <section className="piano-roll-panel">
            <div className="instrument-heading">
              <div><span className="panel-label">PIANO ROLL</span><strong>Basic Synth MIDI Editor</strong></div>
              <span>{notes.length} note{notes.length === 1 ? "" : "s"}</span>
            </div>

            <div className="piano-roll">
              <div className="piano-roll-labels">
                {PIANO_ROLL_NOTES.map((note) => (
                  <button key={note} type="button" className={selectedNote === note ? "roll-note-label selected" : "roll-note-label"} onClick={() => setSelectedNote(note)}>
                    {note}
                  </button>
                ))}
              </div>

              <div
                className="piano-roll-grid"
                onPointerDown={(event) => {
                  if (event.target !== event.currentTarget) return;
                  const rect = event.currentTarget.getBoundingClientRect();
                  const startBeat = Math.max(0, Math.min(GRID_BEATS - 1, Math.floor((event.clientX - rect.left) / BEAT_WIDTH)));
                  const row = Math.max(0, Math.min(PIANO_ROLL_NOTES.length - 1, Math.floor((event.clientY - rect.top) / 28)));
                  addPianoRollNote(PIANO_ROLL_NOTES[row], startBeat);
                }}
              >
                <div className="playhead" style={{ left: beat * BEAT_WIDTH }} />
                {PIANO_ROLL_NOTES.map((note) => (
                  <div className="roll-row" key={note}>
                    {Array.from({ length: GRID_BEATS }, (_, index) => <div className="roll-cell" key={index} />)}
                  </div>
                ))}
                {notes.map((note) => {
                  const row = PIANO_ROLL_NOTES.indexOf(note.note as (typeof PIANO_ROLL_NOTES)[number]);
                  return (
                    <div
                      key={note.id}
                      className={selectedId === note.id ? "midi-note selected" : "midi-note"}
                      style={{ left: note.startBeat * BEAT_WIDTH + 2, top: row * 28 + 3, width: Math.max(BEAT_WIDTH - 4, note.durationBeats * BEAT_WIDTH - 4) }}
                      onPointerDown={(event) => beginNoteDrag(event, note, "move")}
                      onPointerMove={continueNoteDrag}
                      onPointerUp={() => { dragRef.current = null; }}
                      onPointerCancel={() => { dragRef.current = null; }}
                      onDoubleClick={() => removePianoRollNote(note.id)}
                    >
                      <span>{note.note}</span>
                      <button
                        type="button"
                        className="note-resize"
                        aria-label="Resize note"
                        onPointerDown={(event) => beginNoteDrag(event, note, "resize")}
                        onPointerMove={continueNoteDrag}
                        onPointerUp={() => { dragRef.current = null; }}
                        onPointerCancel={() => { dragRef.current = null; }}
                      />
                    </div>
                  );
                })}
              </div>
            </div>

            <div className="note-editor-bar">
              <span>{selected ? selected.note + " • Step " + (selected.startBeat + 1) + " • " + selected.durationBeats + " step" + (selected.durationBeats === 1 ? "" : "s") : "Select a note to edit"}</span>
              {selected && <>
                <label>Velocity <input type="range" min="0.1" max="1" step="0.05" value={selected.velocity} onChange={(e) => updateNote(selected.id, { velocity: Number(e.target.value) })} /></label>
                <button type="button" onClick={() => removePianoRollNote(selected.id)}>Delete</button>
              </>}
            </div>
          </section>

          <section className="instrument-panel">
            <div className="instrument-heading">
              <div><span className="panel-label">INSTRUMENT</span><strong>NaRye Basic Synth</strong></div><span>{activeNote ?? "Ready"}</span>
            </div>
            <div className="piano">
              {PIANO_KEYS.map((note) => (
                <button
                  key={note}
                  type="button"
                  className={activeNote === note ? "piano-key active" : "piano-key"}
                  onPointerDown={(event) => { event.currentTarget.setPointerCapture(event.pointerId); void playNote(note); }}
                  onPointerUp={() => releaseNote(note)}
                  onPointerCancel={() => releaseNote(note)}
                  onPointerLeave={() => releaseNote(note)}
                ><span>{note.replace(/4|5/, "")}</span></button>
              ))}
            </div>
          </section>

          <section className="recording-panel">
            <div className="instrument-heading">
              <div><span className="panel-label">AUDIO RECORDING</span><strong>NaRye Vocal Track</strong></div>
              <span>{recording === "recording" ? "Recording…" : recording === "recorded" ? "Take ready" : "Ready"}</span>
            </div>
            <div className="recording-controls">
              <button type="button" className={recording === "recording" ? "record-button active" : "record-button"} onClick={() => void toggleRecording()}>
                {recording === "recording" ? "■ Stop Recording" : "● Record"}
              </button>
              {recordingUrl && <audio controls src={recordingUrl} />}
              {recordingUrl && <a className="download-take" href={recordingUrl} download="narye-score-take.webm">Save Take</a>}
            </div>
            {recordingError && <p className="recording-error">{recordingError}</p>}
            <p className="recording-help">Tap Record and allow microphone access. Your take stays in this browser session until you save it.</p>
          </section>

          <section className="drum-panel">
            <div className="instrument-heading">
              <div><span className="panel-label">DRUM MACHINE</span><strong>NaRye Beat Sequencer</strong></div><span>16 steps</span>
            </div>
            <div className="drum-grid">
              {(["kick", "snare", "hat"] as DrumVoice[]).map((voice) => (
                <div className="drum-row" key={voice}>
                  <strong>{voice.toUpperCase()}</strong>
                  <div className="drum-steps">
                    {drumPattern[voice].map((active, index) => (
                      <button
                        type="button"
                        key={index}
                        className={active ? "drum-step active" : "drum-step"}
                        data-current={beat === index && playing ? "true" : "false"}
                        onClick={() => setDrumPattern((current) => ({ ...current, [voice]: current[voice].map((value, step) => step === index ? !value : value) }))}
                      >{index + 1}</button>
                    ))}
                  </div>
                </div>
              ))}
            </div>
          </section>

          <section className="mixer-panel">
            <div className="instrument-heading">
              <div><span className="panel-label">MIXER + EFFECTS</span><strong>Channel Strips</strong></div><span>Master</span>
            </div>
            <div className="mixer-console">
              {mixerChannels.map((channel) => (
                <div className="mixer-channel" key={channel.id}>
                  <strong>{channel.name}</strong>
                  <label>Volume<input type="range" min="0" max="1" step="0.01" value={channel.volume} onChange={(e) => mixer.setVolume(channel.id, Number(e.target.value))} /></label>
                  <span>{Math.round(channel.volume * 100)}%</span>
                  <label>Pan<input type="range" min="-1" max="1" step="0.01" value={channel.pan} onChange={(e) => mixer.setPan(channel.id, Number(e.target.value))} /></label>
                  <span>{channel.pan === 0 ? "Center" : channel.pan < 0 ? "L " + Math.round(Math.abs(channel.pan) * 100) : "R " + Math.round(channel.pan * 100)}</span>
                  <div className="mixer-buttons">
                    <button type="button" className={channel.muted ? "active" : ""} onClick={() => mixer.setMuted(channel.id, !channel.muted)}>M</button>
                    <button type="button" className={channel.solo ? "active" : ""} onClick={() => mixer.setSolo(channel.id, !channel.solo)}>S</button>
                  </div>
                  <div className="effects-box">
                    <span className="effect-title">FX</span>
                    <label>Filter<input type="range" min="800" max="18000" step="100" value={channel.effects.filterFrequency} onChange={(e) => mixer.setFilterFrequency(channel.id, Number(e.target.value))} /></label>
                    <span>{Math.round(channel.effects.filterFrequency / 1000 * 10) / 10} kHz</span>
                    <label>Delay<input type="range" min="0" max="1" step="0.01" value={channel.effects.delayMix} onChange={(e) => mixer.setDelayMix(channel.id, Number(e.target.value))} /></label>
                    <span>{Math.round(channel.effects.delayMix * 100)}%</span>
                    <label>Reverb<input type="range" min="0" max="1" step="0.01" value={channel.effects.reverbMix} onChange={(e) => mixer.setReverbMix(channel.id, Number(e.target.value))} /></label>
                    <span>{Math.round(channel.effects.reverbMix * 100)}%</span>
                  </div>
                </div>
              ))}
              <div className="mixer-channel master-channel">
                <strong>MASTER</strong>
                <label>Output<input type="range" min="0" max="1" step="0.01" value={masterVolume} onChange={(e) => mixer.setMasterVolume(Number(e.target.value))} /></label>
                <span>{Math.round(masterVolume * 100)}%</span>
                <span>Final output</span>
              </div>
            </div>
          </section>

          <div className="lower-panel">
            <div className="panel-card"><span className="panel-label">AUDIO</span><span>Synth + drum engine routed through the mixer</span></div>
            <div className="panel-card"><span className="panel-label">EFFECTS</span><span>Filter • Delay • Reverb per channel</span></div>
            <div className="panel-card"><span className="panel-label">PROJECT</span><span>{notes.length} MIDI notes • {clips.length} arrangement clip{clips.length === 1 ? "" : "s"}{recordingClipId ? " • Vocal take loaded" : ""}</span></div>
          </div>
        </section>
      </section>
    </main>
  );
}
