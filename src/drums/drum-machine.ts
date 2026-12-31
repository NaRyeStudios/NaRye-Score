import { resumeAudioContext } from "../audio/audio-context";

export type DrumVoice = "kick" | "snare" | "hat";

export type DrumPattern = Record<DrumVoice, boolean[]>;

const VOICES: DrumVoice[] = ["kick", "snare", "hat"];

export const createDefaultPattern = (): DrumPattern => ({
  kick: [true, false, false, false, true, false, false, false, true, false, false, false, true, false, false, false],
  snare: [false, false, false, false, true, false, false, false, false, false, false, false, true, false, false, false],
  hat: [true, false, true, false, true, false, true, false, true, false, true, false, true, false, true, false],
});

export class DrumMachine {
  private output: AudioNode | null = null;

  setOutput(output: AudioNode): void {
    this.output = output;
  }

  async trigger(voice: DrumVoice): Promise<void> {
    const context = await resumeAudioContext();
    const destination = this.output ?? context.destination;
    const now = context.currentTime;

    if (voice === "kick") {
      const oscillator = context.createOscillator();
      const gain = context.createGain();
      oscillator.type = "sine";
      oscillator.frequency.setValueAtTime(150, now);
      oscillator.frequency.exponentialRampToValueAtTime(55, now + 0.12);
      gain.gain.setValueAtTime(0.0001, now);
      gain.gain.exponentialRampToValueAtTime(0.7, now + 0.005);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.22);
      oscillator.connect(gain).connect(destination);
      oscillator.start(now);
      oscillator.stop(now + 0.23);
      return;
    }

    const buffer = context.createBuffer(1, context.sampleRate * 0.18, context.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < data.length; i += 1) {
      data[i] = Math.random() * 2 - 1;
    }

    const source = context.createBufferSource();
    const filter = context.createBiquadFilter();
    const gain = context.createGain();

    source.buffer = buffer;
    filter.type = voice === "snare" ? "bandpass" : "highpass";
    filter.frequency.value = voice === "snare" ? 1800 : 6500;
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.exponentialRampToValueAtTime(voice === "snare" ? 0.32 : 0.16, now + 0.002);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + (voice === "snare" ? 0.14 : 0.055));

    source.connect(filter).connect(gain).connect(destination);
    source.start(now);
    source.stop(now + 0.18);
  }

  async triggerPattern(pattern: DrumPattern, step: number): Promise<void> {
    await Promise.all(VOICES.filter((voice) => pattern[voice][step]).map((voice) => this.trigger(voice)));
  }
}
