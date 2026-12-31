# NaRye Score

NaRye Score is NaRye Studios' browser-based digital audio workstation (DAW), designed with an iPhone-first workflow and Vercel deployment in mind.

## Current architecture

The project is being built in controlled layers so the audio engine and project structure stay stable as features are added.

- `src/app/` — application shell and entry point
- `src/audio/` — Web Audio and audio-processing layer
- `src/engine/` — playback and core DAW engine
- `src/project/` — project state, save/load, and persistence
- `src/timeline/` — arrangement and clip editing
- `src/tracks/` — track models and controls
- `src/instruments/` — instruments and samplers
- `src/drums/` — drum sequencer and patterns
- `src/piano-roll/` — MIDI note editing and piano roll
- `src/mixer/` — mixer, routing, and metering
- `src/effects/` — audio effects
- `src/recording/` — microphone recording and takes
- `src/ui/` — reusable interface components
- `public/samples/` — audio sample assets
- `public/presets/` — instrument/effect presets
- `docs/` — architecture and development notes
- `tests/` — tests for the audio engine and application

## Development

The application uses React, TypeScript, and Vite.

```bash
npm install
npm run dev
```

Build for production:

```bash
npm run build
```

The production build is intended to be deployable through Vercel.

## Project direction

The first major build will establish the DAW workspace, audio tracks, transport, piano roll, drum machine, mixer, microphone recording, basic effects, project save/load, and an iPhone-friendly interface.

NaRye-specific branding, instruments, sample libraries, and advanced features will be layered in after the core engine is stable.
