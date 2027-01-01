import { available, bestRoute, connects, type CheckedLink, type Link } from './routing';
import { handheldHeight, lineOfSight } from './sight';
import type { Station, Terrain } from './terrain';

interface Site extends Station {
  name: string;
}

function button(text: string, action: () => void) {
  const element = document.createElement('button');
  element.textContent = text;
  element.onclick = action;
  return element;
}

function toggle(name: string, offline: boolean, action: () => void) {
  const element = button(offline ? 'Restore' : 'Disable', action);
  element.setAttribute('aria-label', element.textContent + ' ' + name);
  element.classList.toggle('outage', offline);
  return element;
}

export function createNetwork(map: HTMLElement, initial: Link[], storageKey: string, grid: Terrain, heights: Uint16Array) {
  const panel = document.querySelector<HTMLElement>('#network')!;
  const routes = document.querySelector<HTMLButtonElement>('#routes')!;
  const origin = document.querySelector<HTMLSelectElement>('#origin')!;
  const destination = document.querySelector<HTMLSelectElement>('#destination')!;
  const result = document.querySelector<HTMLOutputElement>('#route-result')!;
  const restore = document.querySelector<HTMLButtonElement>('#restore')!;
  const linkRows = document.querySelector<HTMLElement>('#network-links')!;
  const siteRows = document.querySelector<HTMLElement>('#network-sites')!;
  const lines = map.querySelector('.links')!;
  const path = map.querySelector('.best-path')!;
  const names = new Map<string, string>();
  let positions = new Map<string, string>();
  let links: Link[] = initial;
  let checked: CheckedLink[] = [];
  const antennaHeights = new Map<string, number>();
  const sites = new Map<string, Site>();
  const outages = new Set<string>();
  let sessionOnly = false;

  try {
    const saved = JSON.parse(localStorage.getItem(storageKey) || 'null');
    if (Array.isArray(saved?.links) && Array.isArray(saved?.outages)) {
      links = saved.links;
      for (const id of saved.outages) outages.add(id);
      for (const [id, height] of Object.entries(saved.antennaHeights ?? {})) {
        if (typeof height === 'number' && height >= 0.1 && height <= 100) antennaHeights.set(id, height);
      }
    }
  } catch {
    sessionOnly = true;
  }

  function evaluate() {
    const site = (id: string) => ({ ...sites.get(id)!, antennaHeight: antennaHeights.get(id) ?? handheldHeight });
    checked = links.map(link => ({
      ...link, sight: lineOfSight(grid, heights, site(link.from), site(link.to)),
    }));
  }

  function draw() {
    const route = bestRoute(checked, outages, origin.value, destination.value);
    const label = route ? route.path.map(id => names.get(id)).join(' → ') + ' · ' + (route.distance / 1000).toFixed(2) + ' km'
      : 'No route · ' + names.get(origin.value) + ' → ' + names.get(destination.value);
    result.textContent = label + (sessionOnly ? ' · Session only' : '');
    result.classList.toggle('outage', !route);
    path.setAttribute('points', route?.path.map(id => positions.get(id)).join(' ') ?? '');
    lines.replaceChildren();
    for (const link of checked) {
      const line = document.createElementNS('http://www.w3.org/2000/svg', 'polyline');
      line.setAttribute('points', positions.get(link.from) + ' ' + positions.get(link.to));
      const down = link.offline || outages.has(link.from) || outages.has(link.to);
      line.classList.toggle('outage', down);
      line.classList.toggle('blocked', !down && !available(link, outages));
      lines.append(line);
    }
    for (const marker of map.querySelectorAll<HTMLElement>('[data-station]')) {
      const offline = outages.has(marker.dataset.station!);
      marker.classList.toggle('outage', offline);
      marker.title = names.get(marker.dataset.station!) + (offline ? ' · Simulated outage' : '');
    }
    restore.disabled = !outages.size && !links.some(link => link.offline);
  }

  function save(rebuild = true) {
    try {
      localStorage.setItem(storageKey, JSON.stringify({ links, outages: [...outages], antennaHeights: Object.fromEntries(antennaHeights) }));
      sessionOnly = false;
    } catch {
      sessionOnly = true;
    }
    if (rebuild) render();
    else {
      evaluate();
      draw();
      updateLinkLabels();
    }
  }

  function updateLinkLabels() {
    const labels = linkRows.querySelectorAll('span');
    for (const [index, link] of checked.entries()) {
      const label = labels[index];
      const name = names.get(link.from) + ' ↔ ' + names.get(link.to);
      const { distance, clearance, obstruction } = link.sight;
      const blocked = clearance <= 0;
      const status = link.offline ? 'Down' : outages.has(link.from) || outages.has(link.to) ? 'Site down'
        : blocked ? 'Blocked by ' + Math.abs(clearance).toFixed(1) + ' m' : 'Clear';
      label.textContent = name + ' · ' + (distance / 1000).toFixed(2) + ' km · ' + status;
      label.classList.toggle('blocked', blocked && status.startsWith('Blocked'));
      label.title = 'Minimum terrain clearance ' + clearance.toFixed(1) + ' m at ' +
        (obstruction / 1000).toFixed(2) + ' km from ' + names.get(link.from);
    }
  }

  function render() {
    evaluate();
    draw();
    linkRows.replaceChildren();
    siteRows.replaceChildren();
    for (const link of links) {
      const row = document.createElement('div');
      const name = names.get(link.from) + ' ↔ ' + names.get(link.to);
      const label = document.createElement('span');
      const remove = button('Unlink', () => {
        links = links.filter(item => item !== link);
        save();
      });
      remove.setAttribute('aria-label', 'Unlink ' + name);
      row.append(label, toggle(name, link.offline, () => {
        link.offline = !link.offline;
        save();
      }), remove);
      linkRows.append(row);
    }
    updateLinkLabels();
    if (!links.length) linkRows.textContent = 'Use + Link to connect two sites.';
    for (const [id, name] of names) {
      const row = document.createElement('div');
      const label = document.createElement('span');
      label.textContent = name + (outages.has(id) ? ' · Down' : '');
      const height = document.createElement('input');
      height.type = 'number';
      height.min = '0.1';
      height.max = '100';
      height.step = '0.1';
      height.value = String(antennaHeights.get(id) ?? handheldHeight);
      height.setAttribute('aria-label', 'Antenna height in metres for ' + name);
      height.onchange = () => {
        if (!height.validity.valid || !height.value) {
          height.value = String(antennaHeights.get(id) ?? handheldHeight);
          return;
        }
        antennaHeights.set(id, height.valueAsNumber);
        save(false);
      };
      row.append(label, height, toggle(name, outages.has(id), () => {
        if (outages.has(id)) outages.delete(id);
        else outages.add(id);
        save();
      }));
      siteRows.append(row);
    }
  }

  function update(markers: Site[], points: Map<string, string>) {
    positions = points;
    names.clear();
    sites.clear();
    for (const site of markers) {
      names.set(site.id, site.name);
      sites.set(site.id, site);
    }
    const valid: Link[] = [];
    for (const link of links) {
      if (!link || !names.has(link.from) || !names.has(link.to) || link.from === link.to ||
        typeof link.offline !== 'boolean' || valid.some(item => connects(item, link.from, link.to))) continue;
      valid.push({ from: link.from, to: link.to, offline: link.offline });
    }
    const changed = valid.length !== links.length || links.some(link => link && "cost" in link);
    links = valid;
    for (const id of outages) if (!names.has(id)) outages.delete(id);
    for (const id of antennaHeights.keys()) if (!names.has(id)) antennaHeights.delete(id);
    for (const select of [origin, destination]) {
      const previous = select.value;
      select.replaceChildren();
      for (const [id, name] of names) select.add(new Option(name, id));
      select.value = names.has(previous) ? previous : select === origin ? 'A' : 'B';
    }
    if (changed) save();
    else render();
  }

  function changeEndpoint(select: HTMLSelectElement, other: HTMLSelectElement) {
    if (select.value === other.value) {
      other.value = [...names.keys()].find(id => id !== select.value)!;
    }
    draw();
  }

  origin.onchange = () => changeEndpoint(origin, destination);
  destination.onchange = () => changeEndpoint(destination, origin);
  restore.onclick = () => {
    outages.clear();
    links.forEach(link => link.offline = false);
    save();
  };
  routes.onclick = () => {
    panel.hidden = !panel.hidden;
    routes.setAttribute('aria-expanded', String(!panel.hidden));
  };

  function link(from: string, to: string) {
    if (links.some(item => connects(item, from, to))) return false;
    links.push({ from, to, offline: false });
    origin.value = from;
    destination.value = to;
    save();
    return true;
  }

  return { update, link };
}
