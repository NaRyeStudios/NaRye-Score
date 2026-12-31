# NaRye Score

NaRye's browser-based digital audio workstation (DAW).

## Master plan

The project is being structured around the NaRye DAW master plan: ambitious architecture, built in controlled layers.

## Initial architecture

- app/ — application shell and UI
- audio/ — audio engine and Web Audio scheduling
- transport/ — playback, tempo, time signature, looping, metronome
- timeline/ — arrangement and clip editing
- tracks/ — track models and controls
- midi/ — MIDI engine and piano roll
- drums/ — drum sequencer and patterns
- instruments/ — instruments and samplers
- recording/ — microphone recording and takes
- mixer/ — mixer, routing, metering
- effects/ — audio effects
- projects/ — project state, save/load, autosave
- export/ — audio rendering and export
- samples/ — sample library and import
- rights/ — credits, splits, sample rights, AI-use records
- tests/ — audio and engine tests
- docs/ — architecture and development notes

The first implementation should extend these layers rather than replacing them as the DAW grows.
