import { getAudioContext } from "../audio/audio-context";

export type MixerChannelState = {
  id: string;
  name: string;
  volume: number;
  pan: number;
  muted: boolean;
  solo: boolean;
};

type ChannelNodes = {
  input: GainNode;
  gain: GainNode;
  pan: StereoPannerNode;
};

export class Mixer {
  private context = getAudioContext();
  private masterGain = this.context.createGain();
  private channels = new Map<string, ChannelNodes>();
  private states = new Map<string, MixerChannelState>();
  private listeners = new Set<(states: MixerChannelState[], masterVolume: number) => void>();
  private masterVolume = 0.85;

  constructor() {
    this.masterGain.gain.value = this.masterVolume;
    this.masterGain.connect(this.context.destination);
  }

  addChannel(id: string, name: string): void {
    if (this.channels.has(id)) return;
    const input = this.context.createGain();
    const gain = this.context.createGain();
    const pan = this.context.createStereoPanner();
    input.connect(gain);
    gain.connect(pan);
    pan.connect(this.masterGain);
    const state = { id, name, volume: 0.85, pan: 0, muted: false, solo: false };
    gain.gain.value = state.volume;
    this.channels.set(id, { input, gain, pan });
    this.states.set(id, state);
    this.emit();
  }

  getChannelInput(id: string): AudioNode {
    this.ensureChannel(id);
    return this.channels.get(id)!.input;
  }

  setVolume(id: string, volume: number): void {
    const channel = this.ensureChannel(id);
    const next = Math.max(0, Math.min(1, volume));
    channel.gain.gain.value = next;
    this.updateState(id, { volume: next });
  }

  setPan(id: string, pan: number): void {
    const channel = this.ensureChannel(id);
    const next = Math.max(-1, Math.min(1, pan));
    channel.pan.pan.value = next;
    this.updateState(id, { pan: next });
  }

  setMuted(id: string, muted: boolean): void {
    this.ensureChannel(id);
    this.updateState(id, { muted });
    this.applySoloLogic();
  }

  setSolo(id: string, solo: boolean): void {
    this.ensureChannel(id);
    this.updateState(id, { solo });
    this.applySoloLogic();
  }

  setMasterVolume(volume: number): void {
    this.masterVolume = Math.max(0, Math.min(1, volume));
    this.masterGain.gain.value = this.masterVolume;
    this.emit();
  }

  subscribe(listener: (states: MixerChannelState[], masterVolume: number) => void): () => void {
    this.listeners.add(listener);
    listener(this.getStates(), this.masterVolume);
    return () => this.listeners.delete(listener);
  }

  getStates(): MixerChannelState[] {
    return Array.from(this.states.values());
  }

  dispose(): void {
    for (const channel of this.channels.values()) {
      channel.input.disconnect();
      channel.gain.disconnect();
      channel.pan.disconnect();
    }
    this.masterGain.disconnect();
    this.channels.clear();
    this.states.clear();
    this.listeners.clear();
  }

  private ensureChannel(id: string): ChannelNodes {
    if (!this.channels.has(id)) this.addChannel(id, id);
    return this.channels.get(id)!;
  }

  private updateState(id: string, changes: Partial<MixerChannelState>): void {
    const state = this.states.get(id);
    if (!state) return;
    this.states.set(id, { ...state, ...changes });
    this.emit();
  }

  private applySoloLogic(): void {
    const hasSolo = Array.from(this.states.values()).some((state) => state.solo);
    for (const [id, state] of this.states) {
      const channel = this.channels.get(id)!;
      const audible = !state.muted && (!hasSolo || state.solo);
      channel.gain.gain.value = audible ? state.volume : 0;
    }
    this.emit();
  }

  private emit(): void {
    for (const listener of this.listeners) listener(this.getStates(), this.masterVolume);
  }
}
