import { audioPath, type Transmission } from './fixtures';

const player = document.querySelector<HTMLAudioElement>('#player')!;
const cache = new Map<string, number[]>();
const clips = new Map<string, Promise<Blob>>();
let decoder: AudioContext | undefined;
let playbackRequest = 0;

function audioBlob(url: string) {
  // Share fixture bytes between the waveform and playback. Local recordings already have a blob URL.
  if (url.startsWith('blob:')) return fetch(url).then(response => response.blob());
  const cached = clips.get(url);
  if (cached) return cached;
  const clip = fetch(url).then(response => {
    if (!response.ok) throw Error('Audio unavailable');
    return response.blob();
  }).catch(error => {
    clips.delete(url);
    throw error;
  });
  clips.set(url, clip);
  return clip;
}

async function peaks(url: string) {
  const existing = cache.get(url);
  if (existing) return existing;
  decoder ??= new AudioContext();
  const clip = await audioBlob(url);
  const samples = (await decoder.decodeAudioData(await clip.arrayBuffer())).getChannelData(0);
  const bars = Array.from({ length: 240 }, (_, i) => {
    const start = Math.floor(i * samples.length / 240);
    const end = Math.floor((i + 1) * samples.length / 240);
    let peak = 0;
    for (let j = start; j < end; j++) peak = Math.max(peak, Math.abs(samples[j]));
    return peak;
  });
  cache.set(url, bars);
  return bars;
}

export async function drawWave(canvas: HTMLCanvasElement, url: string) {
  const bars = await peaks(url);
  const ctx = canvas.getContext('2d')!;
  const scale = 48 / (Math.max(...bars) || 1);
  ctx.fillStyle = '#7aff44';
  bars.forEach((peak, index) => {
    const height = Math.max(1, peak * scale);
    ctx.fillRect(index * 2, 50 - height, 2, height * 2);
  });
}

export async function play(item: Transmission, side: string, mode: string) {
  const request = ++playbackRequest;
  const url = audioPath(item, side, mode);
  if (player.dataset.source === url && !player.paused) {
    player.pause();
    return;
  }
  const position = player.currentTime;
  if (player.dataset.source !== url) {
    const clip = item.recording ? undefined : await audioBlob(url);
    if (request !== playbackRequest) return;
    if (player.dataset.source && !player.dataset.source.startsWith('blob:')) URL.revokeObjectURL(player.src);
    player.dataset.source = url;
    player.src = clip ? URL.createObjectURL(clip) : url;
    player.currentTime = position;
  }
  return player.play();
}

export function stopPlayback() {
  ++playbackRequest;
  player.pause();
  if (player.dataset.source && !player.dataset.source.startsWith('blob:')) URL.revokeObjectURL(player.src);
  delete player.dataset.source;
  player.removeAttribute('src');
  player.load();
}

export async function capture(level: HTMLMeterElement, complete: (clip: Blob, seconds: number) => void) {
  const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
  const context = new AudioContext();
  const analyser = context.createAnalyser();
  context.createMediaStreamSource(stream).connect(analyser);
  const values = new Float32Array(analyser.fftSize);
  const chunks: Blob[] = [];
  const started = performance.now();
  let recorder: MediaRecorder;
  const timer = setInterval(() => {
    analyser.getFloatTimeDomainData(values);
    level.value = Math.min(1, Math.max(...values.map(Math.abs)) * 2);
  }, 60);
  function release() {
    clearInterval(timer);
    stream.getTracks().forEach(track => track.stop());
    void context.close();
    level.value = 0;
  }
  try {
    recorder = new MediaRecorder(stream);
    recorder.ondataavailable = event => chunks.push(event.data);
    recorder.onstop = () => {
      release();
      complete(new Blob(chunks, { type: recorder.mimeType }), (performance.now() - started) / 1000);
    };
    recorder.start();
  } catch (error) {
    release();
    throw error;
  }
  return recorder;
}
