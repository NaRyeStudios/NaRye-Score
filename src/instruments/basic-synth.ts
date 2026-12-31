import { getAudioContext, resumeAudioContext } from "../audio/audio-context";

const NOTE_FREQUENCIES: Record<string, number> = {
  C4: 261.63,
  "C#4": 277.18,
  D4: 293.66,
  "D#4": 311.13,
  E4: 329.63,
  F4: 349.23,
  "F#4": 369.99,
  G4: 392.0,
  "G#4": 415.3,
  A4: 440.0,
  "A#4": 466.16,
  B4: 493.88,
  C5: 523.25,
};

type Voice = {
  oscillator: OscillatorNode;
  gain: GainNode;
};

export class BasicSynth {\n  private output: AudioNode | null = null;\n\n  setOutput(output: AudioNode): void {\n    this.output = output;\n  }
  private voices = new Map<string, Voice>();

  async noteOn(note: string): Promise<void> {
    const frequency = NOTE_FREQUENCIES[note];

    if (!frequency || this.voices.has(note)) {
      return;
    }

    const context = await resumeAudioContext();
    const oscillator = context.createOscillator();
    const gain = context.createGain();

    oscillator.type = "triangle";
    oscillator.frequency.setValueAtTime(frequency, context.currentTime);

    gain.gain.setValueAtTime(0.0001, context.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.22, context.currentTime + 0.02);

    oscillator.connect(gain);
    gain.connect(this.output ?? context.destination);

    oscillator.start();

    this.voices.set(note, { oscillator, gain });
  }

  noteOff(note: string): void {
    const voice = this.voices.get(note);

    if (!voice) {
      return;
    }

    const context = getAudioContext();
    const now = context.currentTime;

    voice.gain.gain.cancelScheduledValues(now);
    voice.gain.gain.setValueAtTime(Math.max(voice.gain.gain.value, 0.0001), now);
    voice.gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.12);
    voice.oscillator.stop(now + 0.13);

    this.voices.delete(note);
  }

  stopAll(): void {
    for (const note of this.voices.keys()) {
      this.noteOff(note);
    }
  }
}
