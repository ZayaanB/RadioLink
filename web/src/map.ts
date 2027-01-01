import { stationName } from './fixtures';
import { loadTerrain, type Station, type Terrain } from './terrain';
import { createNetwork } from './network';

type Point = { x: number; y: number };
type Kind = 'station' | 'relay';
type Marker = Station & { name: string; kind: Kind; custom: boolean };
type Action = Kind | 'move';

const storageKey = 'radiolink.sector.n47w122';
const clamp = (value: number, min: number, max: number) => Math.max(min, Math.min(max, value));

function project(point: Station, grid: Terrain): Point {
  return {
    x: (point.longitude - grid.west) / (grid.east - grid.west),
    y: (grid.north - point.latitude) / (grid.north - grid.south),
  };
}

function readMarkers(grid: Terrain): Marker[] {
  const saved: unknown = JSON.parse(localStorage.getItem(storageKey) || '[]');
  if (!Array.isArray(saved)) return [];
  return saved.filter((m: Marker) => m && typeof m.id === 'string' &&
    typeof m.name === 'string' && m.name.trim().length > 0 && m.name.length <= 24 &&
    (m.kind === 'station' || m.kind === 'relay') && typeof m.custom === 'boolean' &&
    Number.isFinite(m.latitude) && Number.isFinite(m.longitude) &&
    m.latitude >= grid.south && m.latitude <= grid.north &&
    m.longitude >= grid.west && m.longitude <= grid.east);
}

export async function loadMap(map: HTMLElement, refresh: () => void) {
  const { grid, heights, stations, links } = await loadTerrain(map.querySelector('canvas')!);
  const surface = map.querySelector<HTMLElement>('.surface')!;
  const network = createNetwork(map, links, storageKey + '.network', grid, heights);
  const roster = document.querySelector<HTMLElement>('#custom-stations')!;
  const toolbar = document.querySelector<HTMLElement>('.map-toolbar')!;
  const editor = document.querySelector<HTMLElement>('.map-editor')!;
  const form = editor.querySelector('form')!;
  const input = form.querySelector('input')!;
  const help = document.querySelector<HTMLElement>('#map-help')!;
  const controls = new Map(Array.from(document.querySelectorAll<HTMLButtonElement>('[data-map]'),
    button => [button.dataset.map!, button]));
  const control = (action: string) => controls.get(action)!;
  const markers: Marker[] = stations.map(s => ({
    ...s, name: stationName(s.id), kind: s.id === 'Relay' ? 'relay' : 'station', custom: false,
  }));
  const buttons = new Map<string, HTMLButtonElement>();
  let selected: Marker | undefined;
  let placement: Action | undefined;
  let linking = false;
  let linkStart: Marker | undefined;
  let linkMessage = '';
  let zoom = 1;
  let offset: Point = { x: 0, y: 0 };
  let storageError = false;

  try {
    for (const saved of readMarkers(grid)) {
      const initial = markers.find(m => m.id === saved.id);
      if (initial) Object.assign(initial, { latitude: saved.latitude, longitude: saved.longitude });
      else if (saved.custom) markers.push(saved);
    }
  } catch {
    storageError = true;
  }

  function save() {
    try {
      localStorage.setItem(storageKey, JSON.stringify(markers));
      storageError = false;
    } catch {
      storageError = true;
    }
  }

  function updateControls() {
    const scale = Number(zoom.toFixed(2)) + '×';
    if (control('fit').textContent !== scale) control('fit').textContent = scale;
    control('out').disabled = zoom === 1;
    control('in').disabled = zoom === 8;
    for (const action of ['station', 'relay', 'move']) {
      control(action).setAttribute('aria-pressed', String(action === placement));
    }
    control('link').setAttribute('aria-pressed', String(linking));
    editor.hidden = !selected && !placement && !linking;
    form.hidden = !selected?.custom || !!placement || linking;
    control('move').hidden = !selected || !!placement || linking;
    control('remove').hidden = !selected?.custom || !!placement || linking;
    control('cancel').textContent = placement || linking ? 'Cancel' : 'Done';
    map.classList.toggle('placing', !!placement);
    const message = linking ? (linkStart ? 'Link ' + linkStart.name + ' to another site' : 'Select the first site')
      : linkMessage || (placement
      ? 'Choose a location for ' + (placement === 'move' ? selected!.name : 'the ' + placement)
      : selected ? selected.name + ' · ' + selected.latitude.toFixed(4) + '°, ' + selected.longitude.toFixed(4) + '°'
      : 'Drag to pan · Scroll or pinch to zoom');
    const status = message + (storageError ? ' · Session only' : '');
    if (help.textContent !== status) help.textContent = status;
  }

  function updateView() {
    offset.x = clamp(offset.x, 1 - zoom, 0);
    offset.y = clamp(offset.y, 1 - zoom, 0);
    surface.style.transform = 'translate(' + offset.x * 100 + '%, ' + offset.y * 100 + '%) scale(' + zoom + ')';
    for (const marker of markers) {
      const point = project(marker, grid);
      const x = point.x * zoom + offset.x;
      const y = point.y * zoom + offset.y;
      const button = buttons.get(marker.id)!;
      button.hidden = x < 0 || x > 1 || y < 0 || y > 1;
      button.style.left = x * 100 + '%';
      button.style.top = y * 100 + '%';
      button.classList.toggle('top-edge', y > 0.8);
      button.classList.toggle('left-edge', x < 0.2);
      button.classList.toggle('right-edge', x > 0.8);
      button.classList.toggle('selected', marker === selected || marker === linkStart);
    }
    updateControls();
  }

  function redraw() {
    buttons.forEach(button => button.remove());
    buttons.clear();
    roster.replaceChildren();
    const positions = new Map<string, string>();
    for (const marker of markers) {
      const point = project(marker, grid);
      positions.set(marker.id, point.x * 100 + ',' + point.y * 100);
      const button = document.createElement('button');
      button.dataset.station = marker.id;
      button.title = marker.name;
      button.setAttribute('aria-label', marker.name);
      const icon = document.createElement('i');
      icon.dataset.lucide = marker.kind === 'relay' ? 'radio-tower' : 'house';
      const label = document.createElement('span');
      label.textContent = marker.name;
      if (!marker.custom) label.dataset.short = marker.id;
      button.append(icon, label);
      map.append(button);
      buttons.set(marker.id, button);
      if (marker.custom) {
        const row = button.cloneNode(true) as HTMLButtonElement;
        const type = document.createElement('small');
        type.textContent = marker.kind === 'relay' ? 'Relay' : 'Station';
        row.append(type);
        roster.append(row);
      }
    }
    network.update(markers, positions);
    updateView();
    refresh();
  }

  function setView(next: number, anchor: Point, target = anchor) {
    const scale = clamp(next, 1, 8);
    offset.x = target.x - (anchor.x - offset.x) * scale / zoom;
    offset.y = target.y - (anchor.y - offset.y) * scale / zoom;
    zoom = scale;
    updateView();
  }

  const center = { x: 0.5, y: 0.5 };
  function select(id: string) {
    linking = false;
    linkStart = undefined;
    linkMessage = '';
    placement = undefined;
    selected = markers.find(m => m.id === id);
    if (selected) {
      input.value = selected.name;
      const point = project(selected, grid);
      if (buttons.get(id)!.hidden) {
        offset = { x: 0.5 - point.x * zoom, y: 0.5 - point.y * zoom };
      }
    }
    updateView();
  }

  function pickLink(id: string) {
    if (!linking) return false;
    const site = markers.find(m => m.id === id);
    if (!site) return true;
    if (!linkStart) linkStart = site;
    else if (linkStart === site) linkStart = undefined;
    else {
      const added = network.link(linkStart.id, site.id);
      linkMessage = added ? 'Link added · Use Routes to test outages' : 'Link already exists · See Routes';
      linkStart = undefined;
      linking = false;
    }
    updateView();
    return true;
  }

  function place(point: Point) {
    if (!placement) return;
    const latitude = grid.north - clamp((point.y - offset.y) / zoom, 0, 1) * (grid.north - grid.south);
    const longitude = grid.west + clamp((point.x - offset.x) / zoom, 0, 1) * (grid.east - grid.west);
    if (placement === 'move') {
      Object.assign(selected!, { latitude, longitude });
    } else {
      const kind = placement;
      const prefix = kind === 'relay' ? 'Relay' : 'Station';
      let index = 1;
      while (markers.some(m => m.name === prefix + ' ' + index)) index++;
      selected = { id: crypto.randomUUID(), kind, name: prefix + ' ' + index, latitude, longitude, custom: true };
      markers.push(selected);
    }
    placement = undefined;
    input.value = selected!.name;
    save();
    redraw();
  }

  function cancel() {
    if (!placement) selected = undefined;
    placement = undefined;
    linking = false;
    linkStart = undefined;
    linkMessage = '';
    updateView();
  }

  function useControl(action: string) {
    if (action === 'in') return setView(zoom * 1.5, center);
    if (action === 'out') return setView(zoom / 1.5, center);
    if (action === 'fit') return setView(1, center);
    if (action === 'cancel') return cancel();
    if (action === 'link') {
      if (linking) return cancel();
      placement = undefined;
      selected = undefined;
      linkMessage = '';
      linking = true;
      updateView();
      return;
    }
    if (action === 'remove' && selected?.custom) {
      markers.splice(markers.indexOf(selected), 1);
      selected = undefined;
      save();
      redraw();
      return;
    }
    if (action === 'station' || action === 'relay' || action === 'move') {
      linking = false;
      linkStart = undefined;
      linkMessage = '';
      if (action !== 'move') selected = undefined;
      placement = placement === action ? undefined : action;
      updateView();
      if (placement) toolbar.scrollIntoView({ block: 'nearest' });
    }
  }
  for (const element of [toolbar, editor]) {
    element.addEventListener('click', event => {
      const action = (event.target as Element).closest('button')?.dataset.map;
      if (action) useControl(action);
    });
  }
  form.onsubmit = event => {
    event.preventDefault();
    if (!selected?.custom || !input.value.trim()) return;
    selected.name = input.value.trim();
    save();
    redraw();
  };

  function position(event: MouseEvent): Point {
    const rect = map.getBoundingClientRect();
    return { x: (event.clientX - rect.left) / rect.width, y: (event.clientY - rect.top) / rect.height };
  }
  map.addEventListener('wheel', event => {
    if (event.metaKey || event.deltaY === 0) return;
    if (!event.ctrlKey && event.deltaY > 0 && zoom === 1) return;
    event.preventDefault();
    const factor = event.ctrlKey ? 0.01 : event.deltaMode === 0 ? 0.002 : 0.04;
    setView(zoom * Math.exp(-event.deltaY * factor), position(event));
  }, { passive: false });

  const pointers = new Map<number, Point>();
  let dragged = false;
  function gesture() {
    const [a, b] = pointers.values();
    if (!b) return { point: a, distance: 0 };
    return {
      point: { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 },
      distance: Math.hypot((a.x - b.x) * map.clientWidth, (a.y - b.y) * map.clientHeight),
    };
  }
  map.onpointerdown = event => {
    if (event.button !== 0 || pointers.size >= 2) return;
    if (!pointers.size) dragged = false;
    else dragged = true;
    pointers.set(event.pointerId, position(event));
    (event.target as Element).setPointerCapture(event.pointerId);
  };
  map.onpointermove = event => {
    if (!pointers.has(event.pointerId)) return;
    const before = gesture();
    const next = position(event);
    if (!dragged && Math.hypot((next.x - before.point.x) * map.clientWidth,
      (next.y - before.point.y) * map.clientHeight) < 5) return;
    dragged = true;
    pointers.set(event.pointerId, next);
    const after = gesture();
    const factor = before.distance > 0 ? after.distance / before.distance : 1;
    setView(zoom * factor, before.point, after.point);
  };
  map.onpointerup = event => {
    if (!pointers.delete(event.pointerId)) return;
    const point = position(event);
    if (!dragged && placement && point.x >= 0 && point.x <= 1 && point.y >= 0 && point.y <= 1) {
      place(point);
      dragged = true;
    }
  };
  map.onpointercancel = map.onlostpointercapture = event => {
    if (pointers.delete(event.pointerId)) dragged = true;
  };
  map.addEventListener('click', event => {
    if (event.detail && dragged) event.stopPropagation();
  }, true);
  map.onkeydown = event => {
    const movement: Record<string, Point> = {
      ArrowLeft: { x: 0.1, y: 0 }, ArrowRight: { x: -0.1, y: 0 },
      ArrowUp: { x: 0, y: 0.1 }, ArrowDown: { x: 0, y: -0.1 },
    };
    const delta = movement[event.key];
    if (delta) setView(zoom, center, { x: center.x + delta.x, y: center.y + delta.y });
    else if (event.key === '+' || event.key === '=') useControl('in');
    else if (event.key === '-') useControl('out');
    else if (event.key === 'Home') useControl('fit');
    else if (event.key === 'Escape') cancel();
    else if (event.key === 'Enter' && placement) place(center);
    else return;
    event.preventDefault();
  };
  redraw();
  return { select, pickLink };
}
