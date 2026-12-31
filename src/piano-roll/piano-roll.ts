export type PianoRollNote = {
  id: string;
  note: string;
  startBeat: number;
  durationBeats: number;
  velocity: number;
};

export const PIANO_ROLL_NOTES = [
  "C5",
  "B4",
  "A#4",
  "A4",
  "G#4",
  "G4",
  "F#4",
  "F4",
  "E4",
  "D#4",
  "D4",
  "C#4",
  "C4",
] as const;

export function createPianoRollNote(
  note: string,
  startBeat: number,
  durationBeats = 1,
): PianoRollNote {
  return {
    id: crypto.randomUUID(),
    note,
    startBeat,
    durationBeats,
    velocity: 0.8,
  };
}
