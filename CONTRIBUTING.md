# Contributing To GlowCamp

Thank you for helping make loop-based music creation accessible again.

## Before Starting

- Search existing issues before opening a duplicate.
- Keep changes focused and explain the user-facing reason.
- Do not add copyrighted sample packs, promotional artwork, or proprietary
  Soundcamp assets.
- Test with both mouse and keyboard. Touch testing is strongly encouraged.

## Local Development

For the Windows desktop edition:

```powershell
npm install
npm start
```

For the web edition, start a local server from the repository root:

```powershell
python -m http.server 5177 --bind 127.0.0.1
```

Open <http://127.0.0.1:5177/>.

Desktop release builds are created with:

```powershell
npm run dist:portable
npm run dist:installer
```

## Pull Requests

Include:

- What changed
- Why it changed
- How you tested it
- Screenshots for visible interface changes
- Any browser or audio limitations that remain

Keep unrelated formatting or refactoring out of feature and bug-fix pull
requests.

## Reporting Audio Bugs

Please include:

- Desktop app version, or browser and version
- Operating system
- Audio input/output device type
- Whether the problem affects One Shot, Loop, microphone recording, or WAV
  recording
- Exact reproduction steps

Never upload private recordings without the performers' permission.
