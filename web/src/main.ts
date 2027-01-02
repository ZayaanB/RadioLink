import '@fontsource/barlow-condensed/latin-600.css';
import '@fontsource/barlow-condensed/latin-700.css';
import '@fontsource/ibm-plex-mono/latin-500.css';
import './style.css';
import { createIcons, RadioTower, Radio, RadioReceiver, House, Search, Pin, Link, Unlink, MoveUp, Save, Play, FileText, Pause } from 'lucide';
import { audioPath, stationName, transmissions, type Transmission } from './fixtures';
import { capture, drawWave, play, stopPlayback } from './audio';
import { loadMap } from './map';
import { readDispatch, editDispatch } from './dispatch';

const icons = { RadioTower, Radio, RadioReceiver, House, Search, Pin, Link, Unlink, MoveUp, Save, Play, FileText, Pause };
const get = <T extends HTMLElement = HTMLElement>(selector: string) => document.querySelector<T>(selector)!;
const all = (selector: string) => document.querySelectorAll<HTMLElement>(selector);
const channel = get<HTMLSelectElement>('#channel');
const search = get<HTMLInputElement>('input[type=search]');
const player = get<HTMLAudioElement>('#player');
const record = get<HTMLButtonElement>('#record');
const level = get<HTMLMeterElement>('#level');
const storage = get<HTMLMeterElement>('#storage');
const flags = new Set<string>();
try {
  const saved: unknown = JSON.parse(localStorage.getItem('radiolink.bookmarks') || '[]');
  if (Array.isArray(saved)) saved.forEach(key => flags.add(key));
} catch {
  notice('Bookmarks unavailable in this browser session.');
}
let selected = transmissions[1];
let station = '';
let localStation = 'A';
let dispatchReady = false;
let showSample = false;
let mode = 'cleaned';
let recorder: MediaRecorder | undefined;
let recordingBytes = 0;
const sampleBytes = 231971; // Total size of the bundled Opus fixtures.
let requested = false;
let page = 'home';
let sector: Awaited<ReturnType<typeof loadMap>> | undefined;

function notice(message: string) {
  get('#notice').textContent = message;
  get('#notice').hidden = !message;
}

async function loadStation() {
  // The static preview has no dispatch API and uses the bundled demo identity.
  const response = await fetch('/api/station', { cache: 'no-store' });
  if (response.status === 404) return;
  if (!response.ok) throw new Error('Station unavailable');
  const identity = await response.json();
  if (identity.version !== 1 || typeof identity.station !== 'string' || typeof identity.session !== 'string') {
    throw new Error('Invalid station identity');
  }
  localStation = identity.station;
  const local = get('.watch .station');
  local.dataset.station = localStation;
  local.textContent = stationName(localStation);
  get('#session').textContent = 'Session · ' + identity.session;
  for (const code of ['A', 'B']) {
    get('.roster [data-station="' + code + '"] small').textContent =
      code === localStation ? 'Local' : code === 'A' ? '18:10' : '18:12';
  }
  dispatchReady = true;
  await refreshDispatch();
  get('#new-request').hidden = false;
}

async function refreshDispatch(request?: string) {
  const events = await readDispatch();
  const others = transmissions.filter(item => !item.event);
  transmissions.splice(0, transmissions.length, ...events, ...others);
  const current = events.find(item => item.request === request) ?? events[0];
  if (current) {
    station = '';
    channel.value = current.channel;
    select(current);
  } else {
    showReview();
  }
  showLists();
}

function flagKey(flag: string) {
  return (flag === 'saved' ? selected.request : selected.id) + ':' + flag;
}

function showDispatch(group: Transmission[]) {
  const latest = group[0];
  const kind = latest.event!.kind;
  const status = get('#status');
  const states = { request: 'Open', 'read-back': 'Review', dispute: 'Disputed', confirm: 'Confirmed' };
  status.textContent = states[kind];
  status.classList.toggle('disputed', kind === 'dispute');
  get('#title').textContent = latest.request + ' · CH ' + latest.channel;
  const messages = get('#messages');
  messages.replaceChildren();
  for (const item of group.slice().reverse()) {
    const row = document.createElement('div');
    const caption = document.createElement('b');
    caption.textContent = item.station + ' · ' + item.title;
    row.append(caption);
    if (item.event!.kind === 'request' || item.event!.kind === 'read-back') {
      const text = document.createElement('p');
      text.textContent = item.text;
      row.append(text);
    }
    messages.append(row);
  }
  const action = get('#action');
  action.replaceChildren();
  action.hidden = kind === 'confirm';
  const add = (type: 'read-back' | 'dispute' | 'confirm', text: string) => {
    const button = document.createElement('button');
    button.textContent = text;
    button.onclick = () => editDispatch(type, latest, latest.channel, refreshDispatch);
    action.append(button);
  };
  if (kind === 'read-back') {
    add('dispute', 'Dispute');
    add('confirm', 'Confirm');
  } else if (kind !== 'confirm') {
    add('read-back', kind === 'dispute' ? 'Log corrected read-back' : 'Log read-back');
  }
}

function showReview() {
  const empty = dispatchReady && !showSample && !selected.event && !selected.recording;
  const group = transmissions.filter(item => item.request === selected.request &&
    Boolean(item.event) === Boolean(selected.event));
  get('.playback').hidden = !!selected.event || empty;
  if (empty) {
    get('#title').textContent = 'Radio dispatch';
    get('#status').textContent = 'Ready';
    get('#status').classList.remove('disputed');
    get('#messages').textContent = 'No requests logged for this station.';
    get('#action').hidden = false;
    get('#action').innerHTML = '<button data-new-request>New request</button>';
    return;
  }
  if (selected.event) {
    showDispatch(group);
    return;
  }
  const disputed = selected.request === 'A-17';
  get('#title').textContent = (dispatchReady && !selected.recording ? 'Demo · ' : '') + selected.request + ' · ' + selected.title;
  const status = get('#status');
  status.textContent = disputed ? 'Disputed' : selected.recording ? 'Local' : 'Reported';
  status.classList.toggle('disputed', disputed);
  get('#messages').innerHTML = group.slice().reverse().map(item =>
    '<button data-item="' + item.id + '" aria-pressed="' + (item === selected) + '"><b>' +
    item.station + '</b>' + item.text + '</button>'
  ).join('');
  get('#action').hidden = !disputed;
  get('#action').innerHTML = disputed
    ? '<button id="correction">' + (requested ? 'Awaiting read-back' : 'Request correction') + '</button>'
    : '';
  get('#utterance').textContent = selected.request + ' · ' + (selected.id === 'request' ? 'Original request' :
    selected.id === 'reply' ? 'Read-back' : selected.recording ? 'Local recording' : 'Route report');
  all('[data-mode]').forEach(button => {
    button.hidden = Boolean(selected.recording);
    button.setAttribute('aria-pressed', String(button.dataset.mode === mode));
  });
  all('[data-flag]').forEach(button => {
    button.setAttribute('aria-pressed', String(flags.has(flagKey(button.dataset.flag!))));
    (button as HTMLButtonElement).disabled = !!selected.recording;
  });
  const sides = selected.recording ? ['local'] : ['original', 'received'];
  get('#waves').innerHTML = sides.map(side =>
    '<div class="wave"><b>' + side + '</b><button data-play="' + side + '" aria-label="Play ' + side +
    '"><i data-lucide="play"></i></button><canvas width="480" height="100" aria-label="' + side + ' waveform"></canvas></div>'
  ).join('');
  all('.wave canvas').forEach((canvas, index) => {
    drawWave(canvas as HTMLCanvasElement, audioPath(selected, sides[index], mode))
      .catch(() => notice('Waveform unavailable. Try playback directly.'));
  });
}

function row(item: Transmission, type: string) {
  const date = item.date.toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
  const title = item.request + ' ' + item.title;
  const source = stationName(item.station);
  const time = '<time>' + item.time + '</time>';
  const prefix = '<button class="entry" data-item="' + item.id + '">';
  if (item.event) {
    const entry = document.createElement('button');
    entry.className = 'entry';
    entry.dataset.item = item.id;
    for (const value of [item.time, source, 'CH ' + item.channel, item.label]) {
      const cell = document.createElement('span');
      cell.textContent = value;
      entry.append(cell);
    }
    return entry.outerHTML;
  }
  if (type === 'log') return prefix + time + '<span>' + source + '</span><span>CH ' + item.channel +
    '</span><span>' + item.label + '</span></button>';
  if (type === 'recordings') return '<div class="clip"><button data-clip="' + item.id +
    '" aria-label="Play ' + title + ' from ' + source + '"><i data-lucide="play"></i></button>' +
    prefix + time + '<span>' + title + '</span><span>' + source + ' · CH ' + item.channel +
    '</span><time>' + item.duration + '</time></button></div>';
  return prefix + '<i data-lucide="file-text"></i><time>' + date + ' ' + item.time.slice(0, 5) +
    '</time><span>' + title + ' — ' + item.text + '</span></button>';
}

function showLists() {
  if (station && !document.querySelector('[data-station="' + CSS.escape(station) + '"]')) {
    station = '';
  }
  const filtered = transmissions.filter(item =>
    (!station || item.station === station) && (!channel.value || item.channel === channel.value));
  // Home's transcript preview spans the watch channels. The log follows the selected channel.
  const history = page === 'home' ? transmissions.filter(item => !station || item.station === station) : filtered;
  const today = new Date();
  const earliest = new Date(today.getFullYear(), today.getMonth(), today.getDate() - 6);
  const lists = {
    log: filtered.filter(item => !dispatchReady || item.event || item.recording),
    recordings: filtered.filter(item => item.duration && item.date.toDateString() === today.toDateString()),
    transcripts: history.filter(item => !item.event && !item.recording && item.station !== 'Relay' &&
      (page !== 'home' || item.date >= earliest) &&
      [item.title, item.text, item.request, stationName(item.station), item.channel].join(' ').toLowerCase()
        .includes(search.value.trim().toLowerCase())),
    archive: filtered.filter(item => flags.has(item.request + ':saved') ||
      flags.has(item.id + ':audio') || flags.has(item.id + ':text')),
  };
  for (const [type, items] of Object.entries(lists)) {
    const visible = page === 'home' ? items.slice(0, type === 'log' ? 3 : 2) : items;
    get('#' + type).innerHTML = visible.map(item => row(item, type)).join('') ||
      '<p class="empty">No matching entries</p>';
  }
  for (const button of all('[data-station], [data-channel]')) {
    const active = button.dataset.channel === channel.value || button.dataset.station === station;
    button.setAttribute('aria-pressed', String(active));
  }
  createIcons({ icons });
}

function render() {
  const target = location.hash.slice(1);
  page = ['logs', 'recordings', 'transcripts', 'archive'].includes(target) ? target : 'home';
  for (const tab of all('nav a')) {
    if (tab.getAttribute('href') === '#' + page) tab.setAttribute('aria-current', 'page');
    else tab.removeAttribute('aria-current');
  }
  const home = page === 'home';
  get('main').classList.toggle('detail', !home);
  get('.map').hidden = !home;
  get('.map-toolbar').hidden = !home;
  get('.map-info').hidden = !home;
  get('.route-summary').hidden = !home;
  get('#network').hidden = !home || get('#routes').getAttribute('aria-expanded') !== 'true';
  if (!home) {
    sector?.select('');
    get('.map-editor').hidden = true;
  }
  get('.sector').hidden = !home && page !== 'logs';
  for (const name of ['recordings', 'transcripts', 'archive']) {
    get('.' + name).hidden = page !== name && !(home && name !== 'archive');
  }
  get('.transcripts h2').textContent = home ? 'Transcripts · Last 7 days' : 'Transcripts';
  showReview();
  showLists();
}

function select(item: Transmission) {
  if (item !== selected) stopPlayback();
  selected = item;
  showSample = !item.event && !item.recording;
  showReview();
  createIcons({ icons });
}

async function toggleRecord() {
  if (recorder) {
    recorder.stop();
    record.disabled = true;
    return;
  }
  stopPlayback();
  record.disabled = true;
  notice('Waiting for microphone permission…');
  try {
    recorder = await capture(level, (clip, seconds) => {
      recorder = undefined;
      record.disabled = false;
      get('#record b').textContent = 'Record';
      record.setAttribute('aria-pressed', 'false');
      if (!clip.size) return notice('No audio captured.');
      const date = new Date();
      const id = 'local-' + date.getTime();
      const item: Transmission = {
        id, request: 'Mic-' + (1 + transmissions.filter(t => t.recording).length),
        station: localStation, channel: channel.value || '06', date, title: 'Mic recording',
        time: date.toTimeString().slice(0, 8), label: 'Local microphone', text: 'Session only',
        duration: new Date(seconds * 1000).toISOString().slice(14, 19),
        recording: URL.createObjectURL(clip),
      };
      transmissions.unshift(item);
      recordingBytes += clip.size;
      updateStorage();
      station = '';
      select(item);
      showLists();
      notice('Mic clip available until reload. Save and pin are for demo transmissions only.');
    });
    get('#record b').textContent = 'Stop';
    record.setAttribute('aria-pressed', 'true');
    notice('Recording the local microphone. Stop to review the clip.');
  } catch {
    notice('Microphone unavailable. Check browser permission and input device.');
  }
  record.disabled = false;
}

function updateStorage() {
  storage.value = (recordingBytes + sampleBytes) / (1024 * 1024);
  storage.title = 'Demo storage · 1 MiB sample quota';
}

document.addEventListener('click', async event => {
  const button = (event.target as Element).closest('button');
  if (!button) return;
  const data = button.dataset;
  if (button === record) return toggleRecord();
  if (button.id === 'new-request' || button.hasAttribute('data-new-request')) {
    return editDispatch('request', undefined, channel.value, refreshDispatch);
  }
  if (!recorder) notice('');
  if (data.station) {
    if (page === 'home' && sector?.pickLink(data.station)) return;
    station = station === data.station ? '' : data.station;
    if (page === 'home') sector?.select(station);
  }
  if (data.channel) channel.value = channel.value === data.channel ? '' : data.channel;
  if (data.station || data.channel) showLists();
  if (data.item || data.clip) {
    const item = transmissions.find(entry => entry.id === (data.item || data.clip))!;
    if (!item.duration && !item.event) return notice('Simulated relay report · No audio available.');
    select(item);
  }
  if (data.mode) {
    const playing = !player.paused;
    const side = player.dataset.source?.includes('-received-') ? 'received' : 'original';
    mode = data.mode;
    showReview();
    createIcons({ icons });
    if (playing) await play(selected, side, mode).catch(() => notice('Playback unavailable.'));
  }
  if (data.play || data.clip) {
    try {
      await play(selected, data.play || (selected.recording ? 'local' : 'received'), mode);
    } catch {
      notice('Playback unavailable.');
    }
  }
  if (data.flag) {
    const key = flagKey(data.flag);
    if (flags.has(key)) flags.delete(key);
    else flags.add(key);
    try {
      localStorage.setItem('radiolink.bookmarks', JSON.stringify([...flags]));
    } catch {
      notice('Bookmarks are available for this session only.');
    }
    button.setAttribute('aria-pressed', String(flags.has(key)));
    showLists();
  }
  if (button.id === 'correction') {
    requested = !requested;
    button.textContent = requested ? 'Awaiting read-back' : 'Request correction';
    notice(requested ? 'Ask Outpost B to repeat the quantity over the radio.' : '');
  }
});
channel.onchange = showLists;
search.oninput = showLists;
window.onhashchange = render;
player.ontimeupdate = () => {
  const progress = player.duration ? player.currentTime / player.duration : 0;
  all('.wave canvas').forEach(canvas => canvas.style.setProperty('--progress', progress * 100 + '%'));
};
function showPlayback() {
  all('[data-play], [data-clip]').forEach(button => {
    const side = button.dataset.play || (selected.recording ? 'local' : 'received');
    const active = !player.paused && (!button.dataset.clip || selected.id === button.dataset.clip) &&
      player.dataset.source === audioPath(selected, side, mode);
    button.setAttribute('aria-pressed', String(active));
    button.innerHTML = '<i data-lucide="' + (active ? 'pause' : 'play') + '"></i>';
  });
  createIcons({ icons });
}
player.onplay = player.onpause = showPlayback;
player.onended = stopPlayback;
updateStorage();
render();
loadStation().catch(() => notice('Could not load station identity.'));
loadMap(get('.map'), showLists).then(map => {
  sector = map;
}).catch(() => {
  get('.map-toolbar h2').textContent = 'Terrain unavailable';
  all('[data-map]').forEach(button => button.hidden = true);
});
