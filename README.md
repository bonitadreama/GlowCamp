# GlowCamp

GlowCamp is an open-source loop launcher inspired by the fast, playful workflow
of Samsung Soundcamp's discontinued Looper.

Load or record sounds into a grid of glowing pads, choose whether each pad acts
as a one-shot or continuous loop, perform a song, and export the result as WAV.

## Editions

This repository contains two editions powered by the same HTML, CSS,
JavaScript, and Web Audio code:

- **GlowCamp Desktop for Windows** — an offline Electron app available as a
  portable executable or standard installer.
- **GlowCamp Web** — a local-first browser version for current Chromium-based
  browsers.

## Features

- 32 playable sound pads
- One Shot and Loop modes per pad
- Audio file import by picker or drag and drop
- Microphone recording into a selected pad
- BPM and bar-snap controls
- Pad volume, pitch, mute, naming, and clearing
- Named button sets saved locally with their audio
- GlowCamp project JSON import and export
- Master performance recording
- Stereo PCM WAV export
- Mouse, keyboard, touchscreen, and pen support
- No account or cloud service required

## Run GlowCamp Desktop

Install [Node.js](https://nodejs.org/), then run:

```powershell
npm install
npm start
```

The desktop edition loads all application code locally. It does not require an
internet connection after dependencies have been installed or after a release
has been downloaded.

### Build The Windows App

```powershell
npm run dist:portable
npm run dist:installer
```

Finished files are written to `release/`. Builds are currently unsigned, so
Windows SmartScreen may show an unrecognized-publisher warning until the
project adopts code signing.

## Run GlowCamp Web

GlowCamp should be served from localhost so browser audio and microphone
features work correctly.

### Python

```powershell
python -m http.server 5177 --bind 127.0.0.1
```

Then open:

<http://127.0.0.1:5177/>

### Node.js

```powershell
npx serve .
```

Open the localhost address printed in the terminal.

## Basic Workflow

1. Select a pad.
2. Use **Import Audio** or the red microphone-record button to add a sound.
3. Choose **One Shot** or **Loop** in the pad inspector.
4. Set BPM and Snap as desired.
5. Give the collection a title and press **Save** to store it under Saved Sets.
6. Press **Record Song**, perform with the pads, and press **Stop Song**.
7. Press **Download WAV** to save the finished take.

## Saving Explained

GlowCamp has three related save formats:

- **Save** stores a named button set, including pad audio, in that browser using
  IndexedDB.
- **Project JSON** downloads portable project settings and original file
  references. Audio is not embedded in the JSON yet.
- **Download WAV** downloads the latest recorded performance as a finished
  stereo audio file.

Saved sets in the desktop edition live in GlowCamp's local application data.
Web-edition storage belongs to that browser and device. Clearing app or browser
data can remove locally saved button sets, so export important work.

## Keyboard Controls

- `Space`: start or stop the transport
- `1` through `8`: trigger pads A1 through A8

## Browser Support

GlowCamp is primarily developed for current Chromium-based browsers such as
Chrome and Edge. Firefox and Safari support may vary, particularly for
microphone and live master-output recording.

## Project Status

GlowCamp is an early working prototype. Important planned work includes:

- Portable project bundles with embedded audio
- More robust WAV recording across browsers
- Arrangement and scene workflows
- Waveform trimming
- Per-pad effects
- MIDI input
- Undo and redo
- Signed Windows releases
- macOS and Linux packaging
- Automated audio-engine tests

## Contributing

Bug reports, accessibility improvements, testing, documentation, and code
contributions are welcome. See [CONTRIBUTING.md](CONTRIBUTING.md).

## Name And Attribution

GlowCamp is an independent community project. It is not affiliated with,
endorsed by, or sponsored by Samsung. Samsung, Soundcamp, and related marks
belong to their respective owners.

The interface takes historical inspiration from Soundcamp's discontinued
Looper while using an original name and implementation.

## License

GlowCamp is available under the [MIT License](LICENSE).
