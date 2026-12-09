export function uuid() {
  const b = new Uint8Array(16);
  crypto.getRandomValues(b);
  b[6] = (b[6]! & 15) | 64;
  b[8] = (b[8]! & 63) | 128;
  const h = [...b].map((x) => x.toString(16).padStart(2, '0')).join('');
  return `${h.slice(0, 8)}-${h.slice(8, 12)}-${h.slice(12, 16)}-${h.slice(16, 20)}-${h.slice(20)}`;
}
export const documentId = uuid();
export async function claimTab() {
  let id = sessionStorage.getItem('tripplanner-client') ?? uuid();
  if (typeof BroadcastChannel !== 'undefined') {
    const channel = new BroadcastChannel('tripplanner-writers');
    channel.onmessage = (event) => {
      const m = event.data as { type: string; id: string; document: string; target?: string };
      if (m.document === documentId) return;
      if (m.type === 'claim' && m.id === id)
        channel.postMessage({ type: 'owned', id, document: documentId, target: m.document });
      if (m.type === 'owned' && m.target === documentId && m.id === id) {
        id = uuid();
        sessionStorage.setItem('tripplanner-client', id);
      }
    };
    channel.postMessage({ type: 'claim', id, document: documentId });
    await new Promise((r) => setTimeout(r, 120));
  } else id = uuid();
  sessionStorage.setItem('tripplanner-client', id);
  return id;
}
export class ApiError extends Error {
  constructor(
    readonly code: string,
    readonly status: number,
  ) {
    super(code);
  }
}
export async function request<T>(path: string, body?: unknown, bearer?: string): Promise<T> {
  const response = await fetch(path, {
    method: body === undefined ? 'GET' : 'POST',
    credentials: 'same-origin',
    headers: {
      ...(body === undefined ? {} : { 'Content-Type': 'application/json', 'X-QA-Request': '1' }),
      ...(bearer ? { authorization: 'Bearer ' + bearer } : {}),
    },
    ...(body === undefined ? {} : { body: JSON.stringify(body) }),
    signal: AbortSignal.timeout(10000),
  });
  const value = (await response.json()) as T & { error?: string };
  if (!response.ok) throw new ApiError(value.error ?? 'REQUEST_FAILED', response.status);
  return value;
}
