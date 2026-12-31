import { getAudioContext } from "../audio/audio-context";

export type EffectState = {
  filterFrequency: number;
  delayMix: number;
  reverbMix: number;
};

export class EffectsRack {
  private context = getAudioContext();
  readonly input: GainNode;
  readonly output: GainNode;

  private filter: BiquadFilterNode;
  private dry: GainNode;
  private delay: DelayNode;
  private delayWet: GainNode;
  private reverb: ConvolverNode;
  private reverbWet: GainNode;

  private state: EffectState = {
    filterFrequency: 18000,
    delayMix: 0,
    reverbMix: 0,
  };

  constructor() {
    this.input = this.context.createGain();
    this.output = this.context.createGain();

    this.filter = this.context.createBiquadFilter();
    this.filter.type = "lowpass";
    this.filter.frequency.value = this.state.filterFrequency;
    this.filter.Q.value = 0.5;

    this.dry = this.context.createGain();
    this.delay = this.context.createDelay(1.5);
    this.delay.delayTime.value = 0.24;
    this.delayWet = this.context.createGain();

    this.reverb = this.context.createConvolver();
    this.reverb.buffer = this.createImpulseResponse(1.6, 2.4);
    this.reverbWet = this.context.createGain();

    this.input.connect(this.filter);
    this.filter.connect(this.dry);
    this.filter.connect(this.delay);
    this.filter.connect(this.reverb);

    this.dry.connect(this.output);
    this.delay.connect(this.delayWet).connect(this.output);
    this.reverb.connect(this.reverbWet).connect(this.output);

    this.dry.gain.value = 1;
    this.delayWet.gain.value = 0;
    this.reverbWet.gain.value = 0;
  }

  setFilterFrequency(value: number): void {
    this.state.filterFrequency = Math.max(800, Math.min(18000, value));
    this.filter.frequency.value = this.state.filterFrequency;
  }

  setDelayMix(value: number): void {
    this.state.delayMix = Math.max(0, Math.min(1, value));
    this.delayWet.gain.value = this.state.delayMix;
  }

  setReverbMix(value: number): void {
    this.state.reverbMix = Math.max(0, Math.min(1, value));
    this.reverbWet.gain.value = this.state.reverbMix;
  }

  getState(): EffectState {
    return { ...this.state };
  }

  dispose(): void {
    this.input.disconnect();
    this.filter.disconnect();
    this.dry.disconnect();
    this.delay.disconnect();
    this.delayWet.disconnect();
    this.reverb.disconnect();
    this.reverbWet.disconnect();
    this.output.disconnect();
  }

  private createImpulseResponse(seconds: number, decay: number): AudioBuffer {
    const length = Math.floor(this.context.sampleRate * seconds);
    const buffer = this.context.createBuffer(2, length, this.context.sampleRate);

    for (let channel = 0; channel < buffer.numberOfChannels; channel += 1) {
      const data = buffer.getChannelData(channel);
      for (let i = 0; i < length; i += 1) {
        data[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / length, decay);
      }
    }

    return buffer;
  }
}
