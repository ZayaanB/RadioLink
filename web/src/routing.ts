import type { Sight } from './sight';

export interface Link {
  from: string;
  to: string;
  offline: boolean;
}

export interface CheckedLink extends Link {
  sight: Sight;
}

export function connects(link: Link, a: string, b: string) {
  return (link.from === a && link.to === b) || (link.from === b && link.to === a);
}

export function available(link: CheckedLink, outages: Set<string>) {
  return link.sight.clearance > 0 && !link.offline && !outages.has(link.from) && !outages.has(link.to);
}

export interface Route {
  path: string[];
  distance: number;
}

function compare(a: Route, b: Route) {
  return a.distance - b.distance || a.path.length - b.path.length ||
    a.path.join('\0').localeCompare(b.path.join('\0'), 'en');
}

// Dijkstra on bidirectional links with clear terrain. Distances are in metres.
export function bestRoute(links: CheckedLink[], outages: Set<string>, from: string, to: string): Route | undefined {
  if (outages.has(from) || outages.has(to)) return;
  const pending = new Map<string, Route>([[from, { path: [from], distance: 0 }]]);
  const settled = new Set<string>();
  while (pending.size) {
    const [id, current] = [...pending].sort((a, b) => compare(a[1], b[1]))[0];
    if (id === to) return current;
    pending.delete(id);
    settled.add(id);
    for (const link of links) {
      if (!available(link, outages)) continue;
      const next = link.from === id ? link.to : link.to === id ? link.from : undefined;
      if (!next || settled.has(next)) continue;
      const candidate = { path: [...current.path, next], distance: current.distance + link.sight.distance };
      const existing = pending.get(next);
      if (!existing || compare(candidate, existing) < 0) pending.set(next, candidate);
    }
  }
}
