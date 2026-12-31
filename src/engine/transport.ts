import { resumeAudioContext } from "../audio/audio-context";

export type TransportState = {
  playing: boolean;
  bpm: number;
  beat: number;
};

export class Transport {
  private timer: number | null = null;
  private state: TransportState = {
    playing: false,
    bpm: 120,
    beat: 0,
  };

  private listeners = new Set<(state: TransportState) => void>();

  subscribe(listener: (state: TransportState) => void): () => void {
    this.listeners.add(listener);
    listener(this.state);

    return () => {
      this.listeners.delete(listener);
    };
  }

  private emit(): void {
    for (const listener of this.listeners) {
      listener(this.state);
    }
  }

  private intervalMs(): number {
    return (60_000 / this.state.bpm) / 4;
  }

  async play(): Promise<void> {
    if (this.state.playing) {
      return;
    }

    await resumeAudioContext();

    this.state = {
      ...this.state,
      playing: true,
    };

    this.emit();
    this.startClock();
  }

  stop(): void {
    this.clearClock();

    this.state = {
      ...this.state,
      playing: false,
      beat: 0,
    };

    this.emit();
  }

  setBpm(bpm: number): void {
    const nextBpm = Math.min(240, Math.max(40, Math.round(bpm)));

    this.state = {
      ...this.state,
      bpm: nextBpm,
    };

    if (this.state.playing) {
      this.startClock();
    }

    this.emit();
  }

  getState(): TransportState {
    return this.state;
  }

  dispose(): void {
    this.clearClock();
    this.listeners.clear();
  }

  private startClock(): void {
    this.clearClock();

    this.timer = window.setInterval(() => {
      this.state = {
        ...this.state,
        beat: (this.state.beat + 1) % 16,
      };

      this.emit();
    }, this.intervalMs());
  }

  private clearClock(): void {
    if (this.timer !== null) {
      window.clearInterval(this.timer);
      this.timer = null;
    }
  }
}
