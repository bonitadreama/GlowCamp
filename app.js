const PAD_COUNT = 32;
const STORAGE_KEY = "glowcamp-session-v2";
const LEGACY_STORAGE_KEY = "looper-scs-session-v1";
const RECORDING_DB = "glowcamp-audio";
const RECORDING_STORE = "recordings";
const SET_STORE = "button-sets";
const COLORS = ["#00d7ff", "#22e68a", "#ff7a18", "#ff2e9b", "#995cff"];
const DEFAULT_NAMES = [
  "Kick Drum", "Snare Drum", "Main Chords", "Main Loop", "Arrows", "BE", "Bell 3", "Bell 5",
  "Buildup 1", "Buildup 2", "Drop Fill", "Fill 2", "Grow Hit", "AT", "Bell 2", "Bell 1",
  "Scratch FX", "Chord 1", "Chord 6", "Chord 2", "Chord 5", "Pluck Synth", "Bell 3", "Bell 4",
  "Intro Fill", "Chord 3", "Chord 4", "Chord 5", "Chord 3", "Pluck 1", "Bell 1", "Bell 2"
];

const els = {
  padGrid: document.querySelector("#padGrid"),
  ruler: document.querySelector("#ruler"),
  playhead: document.querySelector("#playhead"),
  playBtn: document.querySelector("#playBtn"),
  playIcon: document.querySelector("#playIcon"),
  restartBtn: document.querySelector("#restartBtn"),
  recordBtn: document.querySelector("#recordBtn"),
  songRecordBtn: document.querySelector("#songRecordBtn"),
  wavBtn: document.querySelector("#wavBtn"),
  bpmInput: document.querySelector("#bpmInput"),
  snapSelect: document.querySelector("#snapSelect"),
  snapReadout: document.querySelector("#snapReadout"),
  projectInput: document.querySelector("#projectInput"),
  audioInput: document.querySelector("#audioInput"),
  demoBtn: document.querySelector("#demoBtn"),
  saveBtn: document.querySelector("#saveBtn"),
  exportBtn: document.querySelector("#exportBtn"),
  libraryList: document.querySelector("#libraryList"),
  savedSetList: document.querySelector("#savedSetList"),
  setTitleInput: document.querySelector("#setTitleInput"),
  selectedLabel: document.querySelector("#selectedLabel"),
  padNameInput: document.querySelector("#padNameInput"),
  volumeInput: document.querySelector("#volumeInput"),
  pitchInput: document.querySelector("#pitchInput"),
  oneShotModeBtn: document.querySelector("#oneShotModeBtn"),
  loopModeBtn: document.querySelector("#loopModeBtn"),
  muteBtn: document.querySelector("#muteBtn"),
  clearBtn: document.querySelector("#clearBtn"),
  dropZone: document.querySelector("#dropZone"),
  statusText: document.querySelector("#statusText")
};

const state = {
  audioContext: null,
  masterGain: null,
  pads: [],
  selected: 0,
  isPlaying: false,
  startTime: 0,
  animationId: 0,
  recorder: null,
  chunks: [],
  stream: null,
  songProcessor: null,
  songSink: null,
  songBuffers: [[], []],
  songSampleRate: 0,
  songWavBlob: null,
  songDuration: 0
};

function createPad(index) {
  return {
    index,
    name: DEFAULT_NAMES[index],
    color: COLORS[index % COLORS.length],
    buffer: null,
    source: null,
    gain: null,
    shots: new Set(),
    playing: false,
    armed: index < 8,
    mode: defaultModeForName(DEFAULT_NAMES[index]),
    muted: false,
    volume: 0.9,
    pitch: 0,
    fileName: "",
    duration: 0
  };
}

function init() {
  state.pads = Array.from({ length: PAD_COUNT }, (_, index) => createPad(index));
  renderRuler();
  renderPads();
  renderLibrary();
  bindEvents();
  loadSession();
  loadLastSong();
  renderSavedSets();
  selectPad(0);
  setStatus("Ready. Add audio to a pad or load the demo kit.");
}

function renderRuler() {
  els.ruler.innerHTML = "";
  for (let i = 1; i <= 16; i += 1) {
    const beat = document.createElement("div");
    beat.className = "beat";
    beat.textContent = i;
    els.ruler.appendChild(beat);
  }
}

function renderPads() {
  els.padGrid.innerHTML = "";
  state.pads.forEach((pad) => {
    const button = document.createElement("button");
    button.className = "pad";
    button.type = "button";
    button.dataset.index = pad.index;
    button.style.setProperty("--accent", pad.color);
    button.innerHTML = `
      <span class="slot">${slotName(pad.index)}</span>
      <span class="name">${escapeHtml(pad.name)}</span>
      <span class="meta">${pad.buffer ? `${modeLabel(pad.mode)} - ${formatTime(pad.duration)}` : modeLabel(pad.mode)}</span>
    `;
    button.addEventListener("click", () => handlePadTap(pad.index));
    els.padGrid.appendChild(button);
  });
  syncPadClasses();
}

function renderLibrary() {
  els.libraryList.innerHTML = "";
  state.pads
    .filter((pad) => pad.buffer)
    .forEach((pad) => {
      const item = document.createElement("button");
      item.className = "library-item";
      item.type = "button";
      item.innerHTML = `<strong>${escapeHtml(pad.name)}</strong><span>${escapeHtml(pad.fileName || slotName(pad.index))} - ${formatTime(pad.duration)}</span>`;
      item.addEventListener("click", () => selectPad(pad.index));
      els.libraryList.appendChild(item);
    });
  if (!els.libraryList.children.length) {
    const empty = document.createElement("p");
    empty.className = "status";
    empty.textContent = "Imported and recorded loops appear here.";
    els.libraryList.appendChild(empty);
  }
}

function bindEvents() {
  els.playBtn.addEventListener("click", toggleTransport);
  els.restartBtn.addEventListener("click", restartArrangement);
  els.recordBtn.addEventListener("click", toggleRecording);
  els.songRecordBtn.addEventListener("click", toggleSongRecording);
  els.wavBtn.addEventListener("click", downloadSongWav);
  els.audioInput.addEventListener("change", (event) => importFiles(event.target.files));
  els.projectInput.addEventListener("change", importProjectFile);
  els.demoBtn.addEventListener("click", loadDemoKit);
  els.saveBtn.addEventListener("click", saveButtonSet);
  els.exportBtn.addEventListener("click", exportSession);
  els.snapSelect.addEventListener("change", () => {
    els.snapReadout.textContent = els.snapSelect.value;
    setStatus(`Snap set to ${els.snapSelect.value} bar${els.snapSelect.value === "1" ? "" : "s"}.`);
  });
  els.padNameInput.addEventListener("input", updateSelectedPad);
  els.volumeInput.addEventListener("input", updateSelectedPad);
  els.pitchInput.addEventListener("input", updateSelectedPad);
  els.oneShotModeBtn.addEventListener("click", () => setSelectedPadMode("one-shot"));
  els.loopModeBtn.addEventListener("click", () => setSelectedPadMode("loop"));
  els.muteBtn.addEventListener("click", () => {
    const pad = selectedPad();
    pad.muted = !pad.muted;
    if (pad.gain) pad.gain.gain.value = pad.muted ? 0 : pad.volume;
    pad.shots.forEach((shot) => {
      shot.gain.gain.value = pad.muted ? 0 : pad.volume;
    });
    syncInspector();
    syncPadClasses();
  });
  els.clearBtn.addEventListener("click", clearSelectedPad);
  ["dragenter", "dragover"].forEach((type) => {
    els.dropZone.addEventListener(type, (event) => {
      event.preventDefault();
      els.dropZone.classList.add("dragover");
    });
  });
  ["dragleave", "drop"].forEach((type) => {
    els.dropZone.addEventListener(type, (event) => {
      event.preventDefault();
      els.dropZone.classList.remove("dragover");
    });
  });
  els.dropZone.addEventListener("drop", (event) => importFiles(event.dataTransfer.files));
  window.addEventListener("keydown", handleKeys);
}

function handleKeys(event) {
  if (event.target.matches("input, select")) return;
  if (event.target.closest(".pad")) return;
  if (event.code === "Space") {
    event.preventDefault();
    toggleTransport();
  }
  const number = Number(event.key);
  if (number >= 1 && number <= 8) handlePadTap(number - 1);
}

function ensureAudio() {
  if (state.audioContext) return state.audioContext;
  state.audioContext = new AudioContext();
  state.masterGain = state.audioContext.createGain();
  state.masterGain.gain.value = 0.9;
  state.masterGain.connect(state.audioContext.destination);
  return state.audioContext;
}

async function toggleTransport() {
  await ensureAudio();
  if (state.audioContext.state === "suspended") await state.audioContext.resume();
  state.isPlaying ? stopAll() : startArrangement();
}

function startArrangement() {
  state.isPlaying = true;
  state.startTime = state.audioContext.currentTime + 0.08;
  state.pads
    .filter((pad) => pad.mode === "loop" && pad.armed && pad.buffer)
    .forEach((pad) => startLoop(pad, state.startTime));
  els.playIcon.textContent = "Stop";
  animatePlayhead();
  syncPadClasses();
  setStatus("Playing. One Shot pads fire once; Loop pads toggle in and out.");
}

function stopAll() {
  state.isPlaying = false;
  state.pads.forEach(stopPad);
  cancelAnimationFrame(state.animationId);
  els.playhead.style.transform = "translateX(0)";
  els.playIcon.textContent = "Play";
  syncPadClasses();
  setStatus("Stopped.");
}

function restartArrangement() {
  if (!state.isPlaying) {
    setStatus("Restart is ready once playback starts.");
    return;
  }
  stopAll();
  startArrangement();
}

function startLoop(pad, when = state.audioContext.currentTime) {
  if (!pad.buffer || pad.playing) return;
  const source = state.audioContext.createBufferSource();
  const gain = state.audioContext.createGain();
  source.buffer = pad.buffer;
  source.loop = true;
  source.playbackRate.value = Math.pow(2, pad.pitch / 12);
  gain.gain.value = pad.muted ? 0 : pad.volume;
  source.connect(gain).connect(state.masterGain);
  source.start(when);
  source.onended = () => {
    pad.playing = false;
    syncPadClasses();
  };
  pad.source = source;
  pad.gain = gain;
  pad.playing = true;
}

function stopLoop(pad) {
  if (pad.source) {
    try {
      pad.source.stop();
    } catch {
      // A stopped AudioBufferSourceNode can throw if it was already ended.
    }
  }
  pad.source = null;
  pad.gain = null;
  pad.playing = false;
}

function stopPad(pad) {
  stopLoop(pad);
  pad.shots.forEach((shot) => {
    try {
      shot.source.stop();
    } catch {
      // A one-shot may already have ended.
    }
  });
  pad.shots.clear();
}

function triggerOneShot(pad) {
  if (!pad.buffer) return;
  const source = state.audioContext.createBufferSource();
  const gain = state.audioContext.createGain();
  const shot = { source, gain };
  source.buffer = pad.buffer;
  source.loop = false;
  source.playbackRate.value = Math.pow(2, pad.pitch / 12);
  gain.gain.value = pad.muted ? 0 : pad.volume;
  source.connect(gain).connect(state.masterGain);
  pad.shots.add(shot);
  source.onended = () => {
    pad.shots.delete(shot);
    syncPadClasses();
  };
  source.start();
  syncPadClasses();
}

function handlePadTap(index) {
  selectPad(index);
  const pad = state.pads[index];
  if (!pad.buffer) {
    setStatus(`${slotName(index)} is empty. Import or record a loop.`);
    return;
  }
  resumeAudio();
  if (pad.mode === "one-shot") {
    triggerOneShot(pad);
    setStatus(`${pad.name} played once.`);
    return;
  }
  togglePadLoop(pad);
}

function togglePadLoop(pad) {
  if (pad.playing) {
    pad.armed = false;
    stopLoop(pad);
    setStatus(`${pad.name} loop stopped.`);
  } else {
    pad.armed = true;
    if (!state.isPlaying) startArrangement();
    else startLoop(pad, nextQuantizedTime());
    setStatus(`${pad.name} looping. Tap again to stop.`);
  }
  syncPadClasses();
}

function resumeAudio() {
  const context = ensureAudio();
  if (context.state === "suspended") {
    context.resume().catch(() => {
      setStatus("Audio is ready, but the browser is waiting for playback permission.");
    });
  }
  return context;
}

function nextQuantizedTime() {
  if (!state.isPlaying) return state.audioContext.currentTime;
  const barSeconds = secondsPerBeat() * 4;
  const snapSeconds = barSeconds * Number(els.snapSelect.value);
  const elapsed = state.audioContext.currentTime - state.startTime;
  const nextSnap = Math.ceil(elapsed / snapSeconds) * snapSeconds;
  return state.startTime + Math.max(nextSnap, 0);
}

async function importFiles(fileList) {
  const files = [...fileList].filter((file) => file.type.startsWith("audio/"));
  if (!files.length) {
    setStatus("That drop did not include an audio file.");
    return;
  }
  await ensureAudio();
  for (const file of files) {
    const target = firstEmptyPadFromSelection();
    const arrayBuffer = await file.arrayBuffer();
    const buffer = await state.audioContext.decodeAudioData(arrayBuffer);
    assignBuffer(target, buffer, file.name);
  }
  renderPads();
  renderLibrary();
  selectPad(state.selected);
  setStatus(`Imported ${files.length} loop${files.length === 1 ? "" : "s"}.`);
  els.audioInput.value = "";
}

function assignBuffer(index, buffer, fileName) {
  const pad = state.pads[index];
  stopPad(pad);
  pad.buffer = buffer;
  pad.duration = buffer.duration;
  pad.fileName = fileName;
  pad.name = fileName ? fileName.replace(/\.[^/.]+$/, "").slice(0, 22) : pad.name;
  pad.armed = pad.mode === "loop";
  state.selected = index;
}

async function toggleRecording() {
  if (state.recorder?.state === "recording") {
    state.recorder.stop();
    return;
  }
  await ensureAudio();
  try {
    state.stream = await navigator.mediaDevices.getUserMedia({ audio: true });
  } catch {
    setStatus("Microphone access was blocked or unavailable.");
    return;
  }
  state.chunks = [];
  state.recorder = new MediaRecorder(state.stream);
  state.recorder.ondataavailable = (event) => state.chunks.push(event.data);
  state.recorder.onstop = finishRecording;
  state.recorder.start();
  els.recordBtn.classList.add("recording");
  setStatus(`Recording into ${slotName(state.selected)}. Press record again to stop.`);
}

async function finishRecording() {
  els.recordBtn.classList.remove("recording");
  state.stream?.getTracks().forEach((track) => track.stop());
  const blob = new Blob(state.chunks, { type: "audio/webm" });
  const buffer = await state.audioContext.decodeAudioData(await blob.arrayBuffer());
  assignBuffer(state.selected, buffer, `Recorded ${slotName(state.selected)}`);
  renderPads();
  renderLibrary();
  selectPad(state.selected);
  setStatus(`Recorded loop placed on ${slotName(state.selected)}.`);
}

async function toggleSongRecording() {
  if (state.songProcessor) {
    els.songRecordBtn.disabled = true;
    setStatus("Finishing WAV...");
    await finishSongRecording();
    return;
  }

  const context = resumeAudio();
  if (!context.createScriptProcessor) {
    setStatus("Song recording is not supported in this browser.");
    return;
  }

  state.songBuffers = [[], []];
  state.songSampleRate = context.sampleRate;
  state.songProcessor = context.createScriptProcessor(4096, 2, 2);
  state.songSink = context.createGain();
  state.songSink.gain.value = 0;
  state.songProcessor.onaudioprocess = (event) => {
    for (let channel = 0; channel < 2; channel += 1) {
      const sourceChannel = Math.min(channel, event.inputBuffer.numberOfChannels - 1);
      state.songBuffers[channel].push(
        new Float32Array(event.inputBuffer.getChannelData(sourceChannel))
      );
    }
  };
  state.masterGain.connect(state.songProcessor);
  state.songProcessor.connect(state.songSink);
  state.songSink.connect(context.destination);

  els.songRecordBtn.classList.add("recording");
  els.songRecordBtn.textContent = "Stop Song";
  els.wavBtn.disabled = true;
  if (!state.isPlaying) startArrangement();
  setStatus("Recording the GlowCamp master output. Perform your song, then press Stop Song.");
}

async function finishSongRecording() {
  try {
    const channels = state.songBuffers.map(concatenateAudioChunks);
    if (!channels[0].length) throw new Error("Empty recording");

    state.songWavBlob = pcmChannelsToWav(channels, state.songSampleRate);
    state.songDuration = channels[0].length / state.songSampleRate;

    els.wavBtn.disabled = false;
    els.wavBtn.textContent = `Download WAV (${formatTime(state.songDuration)})`;
    try {
      await saveLastSong(state.songWavBlob, state.songDuration);
      setStatus("Song recorded and saved locally. Download WAV when you are ready.");
    } catch {
      setStatus("Song recorded. Local saving was unavailable, but the WAV is ready to download.");
    }
  } catch {
    setStatus("The take ended, but GlowCamp could not prepare the WAV.");
  } finally {
    cleanupSongRecorder();
  }
}

function cleanupSongRecorder() {
  if (state.songProcessor && state.masterGain) {
    try {
      state.masterGain.disconnect(state.songProcessor);
    } catch {
      // The recording output may already be disconnected.
    }
  }
  state.songProcessor?.disconnect();
  state.songSink?.disconnect();
  if (state.songProcessor) state.songProcessor.onaudioprocess = null;
  state.songProcessor = null;
  state.songSink = null;
  state.songBuffers = [[], []];
  els.songRecordBtn.disabled = false;
  els.songRecordBtn.classList.remove("recording");
  els.songRecordBtn.textContent = "Record Song";
}

function concatenateAudioChunks(chunks) {
  const length = chunks.reduce((total, chunk) => total + chunk.length, 0);
  const result = new Float32Array(length);
  let offset = 0;
  chunks.forEach((chunk) => {
    result.set(chunk, offset);
    offset += chunk.length;
  });
  return result;
}

function pcmChannelsToWav(channels, sampleRate) {
  const channelCount = channels.length;
  const frameCount = channels[0].length;
  const bytesPerSample = 2;
  const blockAlign = channelCount * bytesPerSample;
  const wav = new ArrayBuffer(44 + frameCount * blockAlign);
  const view = new DataView(wav);

  writeAscii(view, 0, "RIFF");
  view.setUint32(4, 36 + frameCount * blockAlign, true);
  writeAscii(view, 8, "WAVE");
  writeAscii(view, 12, "fmt ");
  view.setUint32(16, 16, true);
  view.setUint16(20, 1, true);
  view.setUint16(22, channelCount, true);
  view.setUint32(24, sampleRate, true);
  view.setUint32(28, sampleRate * blockAlign, true);
  view.setUint16(32, blockAlign, true);
  view.setUint16(34, 16, true);
  writeAscii(view, 36, "data");
  view.setUint32(40, frameCount * blockAlign, true);

  let offset = 44;
  for (let frame = 0; frame < frameCount; frame += 1) {
    for (let channel = 0; channel < channelCount; channel += 1) {
      const sample = Math.max(-1, Math.min(1, channels[channel][frame]));
      view.setInt16(offset, sample < 0 ? sample * 0x8000 : sample * 0x7fff, true);
      offset += bytesPerSample;
    }
  }

  return new Blob([wav], { type: "audio/wav" });
}

function writeAscii(view, offset, text) {
  for (let index = 0; index < text.length; index += 1) {
    view.setUint8(offset + index, text.charCodeAt(index));
  }
}

function downloadSongWav() {
  if (!state.songWavBlob) {
    setStatus("Record a song before downloading a WAV.");
    return;
  }
  const url = URL.createObjectURL(state.songWavBlob);
  const link = document.createElement("a");
  link.href = url;
  link.download = `glowcamp-${fileTimestamp()}.wav`;
  link.click();
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
  setStatus("WAV download started.");
}

async function saveLastSong(blob, duration) {
  const db = await openRecordingDb();
  await new Promise((resolve, reject) => {
    const transaction = db.transaction(RECORDING_STORE, "readwrite");
    transaction.objectStore(RECORDING_STORE).put({
      id: "latest",
      blob,
      duration,
      savedAt: Date.now()
    });
    transaction.oncomplete = resolve;
    transaction.onerror = () => reject(transaction.error);
  });
  db.close();
}

async function loadLastSong() {
  if (!window.indexedDB) return;
  try {
    const db = await openRecordingDb();
    const saved = await new Promise((resolve, reject) => {
      const transaction = db.transaction(RECORDING_STORE, "readonly");
      const request = transaction.objectStore(RECORDING_STORE).get("latest");
      request.onsuccess = () => resolve(request.result);
      request.onerror = () => reject(request.error);
    });
    db.close();
    if (!saved?.blob) return;
    state.songWavBlob = saved.blob;
    state.songDuration = saved.duration || 0;
    els.wavBtn.disabled = false;
    els.wavBtn.textContent = state.songDuration
      ? `Download WAV (${formatTime(state.songDuration)})`
      : "Download WAV";
  } catch {
    // Local recording recovery is optional; the rest of GlowCamp still works.
  }
}

function openRecordingDb() {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open(RECORDING_DB, 2);
    request.onupgradeneeded = () => {
      const db = request.result;
      if (!db.objectStoreNames.contains(RECORDING_STORE)) {
        db.createObjectStore(RECORDING_STORE, { keyPath: "id" });
      }
      if (!db.objectStoreNames.contains(SET_STORE)) {
        db.createObjectStore(SET_STORE, { keyPath: "id" });
      }
    };
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
}

async function loadDemoKit() {
  await ensureAudio();
  const demo = [
    ["Kick Pulse", 55, "sine", 0.25],
    ["Snare Clap", 180, "triangle", 0.18],
    ["Bass Loop", 82, "sawtooth", 1],
    ["Glass Chords", 330, "sine", 1.4],
    ["Hat Ticks", 720, "square", 0.08],
    ["Bell Motif", 520, "sine", 0.7],
    ["Pluck Seq", 260, "triangle", 0.5],
    ["Air Sweep", 110, "sawtooth", 2]
  ];
  demo.forEach(([name, frequency, type, length], index) => {
    const buffer = makeDemoBuffer(frequency, type, length);
    assignBuffer(index, buffer, name);
    state.pads[index].name = name;
  });
  ["one-shot", "one-shot", "loop", "loop", "one-shot", "one-shot", "loop", "one-shot"]
    .forEach((mode, index) => {
      state.pads[index].mode = mode;
      state.pads[index].armed = mode === "loop";
    });
  renderPads();
  renderLibrary();
  selectPad(0);
  setStatus("Demo kit loaded. Press play and tap pads 1-8.");
}

function makeDemoBuffer(frequency, type, length) {
  const sampleRate = state.audioContext.sampleRate;
  const seconds = 4;
  const buffer = state.audioContext.createBuffer(1, seconds * sampleRate, sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < data.length; i += 1) {
    const t = i / sampleRate;
    const phase = 2 * Math.PI * frequency * t;
    const wave = type === "square" ? Math.sign(Math.sin(phase)) : type === "sawtooth" ? 2 * (frequency * t - Math.floor(0.5 + frequency * t)) : Math.sin(phase);
    const gate = (t % length) < Math.min(length * 0.55, 0.35) ? 1 : 0.08;
    const envelope = Math.min(1, t * 18) * Math.min(1, (seconds - t) * 8);
    data[i] = wave * gate * envelope * 0.18;
  }
  return buffer;
}

function selectPad(index) {
  state.selected = index;
  syncInspector();
  syncPadClasses();
}

function selectedPad() {
  return state.pads[state.selected];
}

function syncInspector() {
  const pad = selectedPad();
  els.selectedLabel.textContent = slotName(pad.index);
  els.padNameInput.value = pad.name;
  els.volumeInput.value = pad.volume;
  els.pitchInput.value = pad.pitch;
  els.oneShotModeBtn.setAttribute("aria-pressed", String(pad.mode === "one-shot"));
  els.loopModeBtn.setAttribute("aria-pressed", String(pad.mode === "loop"));
  els.muteBtn.textContent = pad.muted ? "Unmute" : "Mute";
}

function updateSelectedPad() {
  const pad = selectedPad();
  pad.name = els.padNameInput.value || slotName(pad.index);
  pad.volume = Number(els.volumeInput.value);
  pad.pitch = Number(els.pitchInput.value);
  if (pad.gain) pad.gain.gain.value = pad.muted ? 0 : pad.volume;
  if (pad.source) pad.source.playbackRate.value = Math.pow(2, pad.pitch / 12);
  pad.shots.forEach((shot) => {
    shot.gain.gain.value = pad.muted ? 0 : pad.volume;
    shot.source.playbackRate.value = Math.pow(2, pad.pitch / 12);
  });
  renderPads();
  renderLibrary();
  selectPad(pad.index);
}

function setSelectedPadMode(mode) {
  const pad = selectedPad();
  pad.mode = mode;
  if (mode === "one-shot") {
    pad.armed = false;
    stopLoop(pad);
  }
  syncInspector();
  renderPads();
  selectPad(pad.index);
  setStatus(`${pad.name} set to ${modeLabel(mode)}.`);
}

function clearSelectedPad() {
  const pad = selectedPad();
  stopPad(pad);
  const fresh = createPad(pad.index);
  state.pads[pad.index] = fresh;
  renderPads();
  renderLibrary();
  selectPad(fresh.index);
  setStatus(`${slotName(fresh.index)} cleared.`);
}

function syncPadClasses() {
  document.querySelectorAll(".pad").forEach((node) => {
    const pad = state.pads[Number(node.dataset.index)];
    node.classList.toggle("selected", pad.index === state.selected);
    node.classList.toggle("armed", pad.armed && Boolean(pad.buffer));
    node.classList.toggle("playing", pad.playing || pad.shots.size > 0);
    node.classList.toggle("looping", pad.playing);
    node.classList.toggle("muted", pad.muted);
    node.style.setProperty("--accent", pad.color);
  });
}

function animatePlayhead() {
  if (!state.isPlaying) return;
  const barSeconds = secondsPerBeat() * 4;
  const loopSeconds = barSeconds * 16;
  const elapsed = (state.audioContext.currentTime - state.startTime) % loopSeconds;
  const timeline = document.querySelector(".timeline");
  const width = timeline.clientWidth - 86;
  els.playhead.style.transform = `translateX(${(elapsed / loopSeconds) * width}px)`;
  state.animationId = requestAnimationFrame(animatePlayhead);
}

async function saveButtonSet() {
  const title = els.setTitleInput.value.trim();
  if (!title) {
    els.setTitleInput.focus();
    setStatus("Give this button set a title before saving.");
    return;
  }

  try {
    const pads = await Promise.all(state.pads.map(async (pad) => ({
      ...padMetadata(pad),
      audio: pad.buffer ? audioBufferToWavBlob(pad.buffer) : null
    })));
    const db = await openRecordingDb();
    const id = `set-${Date.now()}`;
    await new Promise((resolve, reject) => {
      const transaction = db.transaction(SET_STORE, "readwrite");
      transaction.objectStore(SET_STORE).put({
        id,
        title,
        bpm: Number(els.bpmInput.value),
        snap: Number(els.snapSelect.value),
        pads,
        savedAt: Date.now()
      });
      transaction.oncomplete = resolve;
      transaction.onerror = () => reject(transaction.error);
    });
    db.close();
    saveSession();
    await renderSavedSets();
    setStatus(`Saved "${title}" to the Library with its pad audio.`);
  } catch {
    setStatus("GlowCamp could not save this button set locally.");
  }
}

async function renderSavedSets() {
  if (!window.indexedDB) return;
  els.savedSetList.innerHTML = "";
  try {
    const sets = await getAllButtonSets();
    sets.sort((a, b) => b.savedAt - a.savedAt);
    sets.forEach((set) => {
      const button = document.createElement("button");
      button.type = "button";
      button.className = "saved-set-item";
      button.innerHTML = `<span>${escapeHtml(set.title)}</span><small>${set.pads.filter((pad) => pad.audio).length} sounds</small>`;
      button.addEventListener("click", () => loadButtonSet(set.id));
      els.savedSetList.appendChild(button);
    });
    if (!sets.length) renderEmptySavedSets();
  } catch {
    renderEmptySavedSets("Saved sets are unavailable in this browser.");
  }
}

function renderEmptySavedSets(message = "Named button sets appear here.") {
  const empty = document.createElement("p");
  empty.className = "status";
  empty.textContent = message;
  els.savedSetList.appendChild(empty);
}

async function getAllButtonSets() {
  const db = await openRecordingDb();
  const sets = await new Promise((resolve, reject) => {
    const transaction = db.transaction(SET_STORE, "readonly");
    const request = transaction.objectStore(SET_STORE).getAll();
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
  db.close();
  return sets;
}

async function loadButtonSet(id) {
  try {
    stopAll();
    const db = await openRecordingDb();
    const saved = await new Promise((resolve, reject) => {
      const transaction = db.transaction(SET_STORE, "readonly");
      const request = transaction.objectStore(SET_STORE).get(id);
      request.onsuccess = () => resolve(request.result);
      request.onerror = () => reject(request.error);
    });
    db.close();
    if (!saved) throw new Error("Missing set");

    const context = ensureAudio();
    const restoredPads = [];
    for (let index = 0; index < PAD_COUNT; index += 1) {
      const fresh = createPad(index);
      const stored = saved.pads[index];
      if (stored) Object.assign(fresh, stored, { buffer: null, source: null, gain: null, shots: new Set(), playing: false });
      if (stored?.audio) {
        fresh.buffer = await context.decodeAudioData(await stored.audio.arrayBuffer());
        fresh.duration = fresh.buffer.duration;
      }
      restoredPads.push(fresh);
    }
    state.pads = restoredPads;
    els.bpmInput.value = saved.bpm || 120;
    els.snapSelect.value = String(saved.snap || 4);
    els.snapReadout.textContent = els.snapSelect.value;
    els.setTitleInput.value = saved.title;
    state.selected = 0;
    renderPads();
    renderLibrary();
    selectPad(0);
    saveSession();
    setStatus(`Loaded "${saved.title}" from the Library.`);
  } catch {
    setStatus("GlowCamp could not open that saved button set.");
  }
}

function audioBufferToWavBlob(buffer) {
  const channels = Array.from(
    { length: Math.min(buffer.numberOfChannels, 2) },
    (_, index) => buffer.getChannelData(index)
  );
  return pcmChannelsToWav(channels, buffer.sampleRate);
}

function padMetadata(pad) {
  return {
    name: pad.name,
    color: pad.color,
    volume: pad.volume,
    pitch: pad.pitch,
    muted: pad.muted,
    armed: pad.armed,
    fileName: pad.fileName,
    mode: pad.mode,
    duration: pad.duration
  };
}

function saveSession() {
  const data = {
    bpm: els.bpmInput.value,
    snap: els.snapSelect.value,
    title: els.setTitleInput.value.trim(),
    pads: state.pads.map(padMetadata)
  };
  localStorage.setItem(STORAGE_KEY, JSON.stringify(data));
}

function loadSession() {
  const saved = localStorage.getItem(STORAGE_KEY) || localStorage.getItem(LEGACY_STORAGE_KEY);
  if (!saved) return;
  try {
    const data = JSON.parse(saved);
    els.bpmInput.value = data.bpm || 120;
    els.snapSelect.value = data.snap || 4;
    els.snapReadout.textContent = els.snapSelect.value;
    els.setTitleInput.value = data.title || "";
    data.pads?.forEach((item, index) => Object.assign(state.pads[index], item));
  } catch {
    localStorage.removeItem(STORAGE_KEY);
  }
}

async function importProjectFile(event) {
  const file = event.target.files?.[0];
  if (!file) return;
  try {
    const project = JSON.parse(await file.text());
    if (project.app !== "GlowCamp" || !Array.isArray(project.pads)) {
      throw new Error("Not a GlowCamp project");
    }
    stopAll();
    project.pads.slice(0, PAD_COUNT).forEach((item, index) => {
      const pad = state.pads[index];
      stopPad(pad);
      Object.assign(pad, item, { buffer: null, source: null, gain: null, shots: new Set(), playing: false });
    });
    els.bpmInput.value = project.bpm || 120;
    els.snapSelect.value = String(project.snapBars || 4);
    els.snapReadout.textContent = els.snapSelect.value;
    els.setTitleInput.value = project.title || file.name.replace(/\.json$/i, "");
    renderPads();
    renderLibrary();
    selectPad(0);
    saveSession();
    setStatus("Project imported. Its settings were restored; add audio where the JSON references original files.");
  } catch {
    setStatus("That file is not a valid GlowCamp project.");
  } finally {
    els.projectInput.value = "";
  }
}

function exportSession() {
  const payload = {
    app: "GlowCamp",
    version: 2,
    title: els.setTitleInput.value.trim(),
    bpm: Number(els.bpmInput.value),
    snapBars: Number(els.snapSelect.value),
    pads: state.pads.map((pad) => ({
      slot: slotName(pad.index),
      ...padMetadata(pad),
      hasAudio: Boolean(pad.buffer)
    }))
  };
  const blob = new Blob([JSON.stringify(payload, null, 2)], { type: "application/json" });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = `${safeFileName(els.setTitleInput.value.trim() || "glowcamp-project")}.json`;
  link.click();
  URL.revokeObjectURL(url);
}

function firstEmptyPadFromSelection() {
  for (let offset = 0; offset < PAD_COUNT; offset += 1) {
    const index = (state.selected + offset) % PAD_COUNT;
    if (!state.pads[index].buffer) return index;
  }
  return state.selected;
}

function secondsPerBeat() {
  return 60 / Number(els.bpmInput.value || 120);
}

function slotName(index) {
  return `${String.fromCharCode(65 + Math.floor(index / 8))}${(index % 8) + 1}`;
}

function formatTime(seconds) {
  return `${seconds.toFixed(1)}s`;
}

function fileTimestamp() {
  return new Date().toISOString().replace(/[:.]/g, "-").slice(0, 19);
}

function safeFileName(value) {
  return value.replace(/[<>:"/\\|?*\u0000-\u001f]/g, "-").replace(/\s+/g, "-").slice(0, 80);
}

function defaultModeForName(name) {
  return /kick|snare|fill|hit|fx|arrow|^at$|^be$/i.test(name) ? "one-shot" : "loop";
}

function modeLabel(mode) {
  return mode === "one-shot" ? "ONE SHOT" : "LOOP";
}

function setStatus(message) {
  els.statusText.textContent = message;
}

function escapeHtml(value) {
  return String(value).replace(/[&<>"']/g, (char) => ({
    "&": "&amp;",
    "<": "&lt;",
    ">": "&gt;",
    "\"": "&quot;",
    "'": "&#039;"
  })[char]);
}

init();
