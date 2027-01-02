import type { Transmission } from './fixtures';

type Kind = NonNullable<Transmission['event']>['kind'];
interface DispatchEvent {
  version: number;
  request: string;
  kind: Kind;
  message: string;
  sender: string;
  channel: string;
  timestamp: number;
}

const labels = {
  request: 'Request',
  'read-back': 'Read-back',
  dispute: 'Disputed',
  confirm: 'Confirmed',
};

export async function readDispatch(): Promise<Transmission[]> {
  const response = await fetch('/api/requests', { cache: 'no-store' });
  if (!response.ok) throw new Error('Could not load the station log.');
  const events: DispatchEvent[] = await response.json();
  return events.map(event => {
    const date = new Date(event.timestamp * 1000);
    const label = labels[event.kind];
    return {
      id: 'event-' + event.version,
      event: { version: event.version, kind: event.kind },
      request: event.request,
      station: event.sender,
      channel: event.channel,
      date,
      time: date.toTimeString().slice(0, 8),
      title: label,
      text: event.message || label,
      label: event.request + ' · ' + label + (event.message ? ' · ' + event.message : ''),
      duration: '',
    };
  });
}

const dialog = document.querySelector<HTMLDialogElement>('#dispatch-dialog')!;
const form = dialog.querySelector('form')!;
const message = form.querySelector('textarea')!;
const channel = form.querySelector('select')!;
const error = dialog.querySelector<HTMLElement>('#dispatch-error')!;
const submit = dialog.querySelector<HTMLButtonElement>('#save-entry')!;
const dismiss = dialog.querySelector<HTMLButtonElement>('#dismiss-entry')!;
dismiss.onclick = () => dialog.close();
dialog.oncancel = event => { if (submit.disabled) event.preventDefault(); };

export function editDispatch(kind: Kind, latest: Transmission | undefined, watchChannel: string,
                             refresh: (request: string) => Promise<void>) {
  form.reset();
  error.textContent = '';
  const creating = kind === 'request';
  const decision = kind === 'confirm' || kind === 'dispute';
  const title = creating ? 'New request' : latest!.request + ' · ' + labels[kind];
  dialog.querySelector('#dispatch-title')!.textContent = title;
  const reply = dialog.querySelector<HTMLElement>('#reviewed-reply')!;
  reply.hidden = !decision;
  reply.textContent = decision ? latest!.text : '';
  dialog.querySelector<HTMLElement>('#request-channel')!.hidden = !creating;
  dialog.querySelector<HTMLElement>('#dispatch-text')!.hidden = decision;
  channel.value = watchChannel || '06';
  message.required = !decision;
  submit.textContent = kind === 'dispute' ? 'Mark disputed' : kind === 'confirm' ? 'Confirm' : 'Save';
  dialog.showModal();
  if (!decision) message.focus();

  form.onsubmit = async event => {
    event.preventDefault();
    if (submit.disabled) return;
    const text = message.value.trim();
    if (!decision && !text) {
      error.textContent = 'Enter a message.';
      return;
    }
    submit.disabled = dismiss.disabled = true;
    error.textContent = '';
    const body = creating ? { kind, message: text, channel: channel.value }
      : { kind, message: text, request: latest!.request, version: latest!.event!.version };
    try {
      const response = await fetch('/api/requests', {
        method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body),
      });
      const data = await response.json();
      if (response.status === 409) {
        dialog.close();
        await refresh(latest!.request);
        throw new Error(data.error);
      }
      if (!response.ok) throw new Error(data.error || 'Could not save this entry.');
      dialog.close();
      await refresh(data.request);
    } catch (err) {
      const text = err instanceof Error ? err.message : 'Check the station connection.';
      if (dialog.open) error.textContent = text;
      else {
        const notice = document.querySelector<HTMLElement>('#notice')!;
        notice.textContent = text;
        notice.hidden = false;
      }
    } finally {
      submit.disabled = dismiss.disabled = false;
    }
  };
}
