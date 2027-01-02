export interface Transmission {
  event?: { version: number; kind: 'request' | 'read-back' | 'dispute' | 'confirm' };
  id: string;
  request: string;
  title: string;
  station: string;
  channel: string;
  time: string;
  date: Date;
  text: string;
  label: string;
  duration: string;
  recording?: string;
}

const today = new Date();
const yesterday = new Date(today);
yesterday.setDate(today.getDate() - 1);

export const transmissions: Transmission[] = [
  {
    id: 'reply', request: 'A-17', title: 'Water request', station: 'B',
    channel: '06', time: '18:12:04', date: today, duration: '00:06',
    text: '50 bottles of water', label: 'Read-back: water (50 bottles)',
  },
  {
    id: 'request', request: 'A-17', title: 'Water request', station: 'A',
    channel: '06', time: '18:10:27', date: today, duration: '00:08',
    text: '15 bottles of water', label: 'Request: water (15 bottles)',
  },
  {
    id: 'relay', request: 'R-01', title: 'Relay report', station: 'Relay',
    channel: '06', time: '18:08:41', date: today, duration: '',
    text: 'Traffic OK', label: 'Simulated: traffic OK',
  },
  {
    id: 'route', request: 'A-16', title: 'Route status', station: 'B',
    channel: '09', time: '17:04:00', date: yesterday, duration: '00:06',
    text: 'Passable, minor terrain risk', label: 'Route status: passable',
  },
];

export function stationName(station: string) {
  return station === 'Relay' || station === 'Unknown peer' ? station : 'Outpost ' + station;
}

export function audioPath(item: Transmission, side: string, mode: string) {
  if (item.recording) return item.recording;
  return 'audio/' + item.id + '-' + side + '-' + mode + '.opus';
}
