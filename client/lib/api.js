/* Talking to the Express API (proxied by Next on the same origin: /api/...). */

// each open tab has its own id; the server names it on change events so a tab
// can ignore the echo of its own saves (like BroadcastChannel never echoes)
export const CLIENT_ID = typeof crypto !== 'undefined' && crypto.randomUUID
  ? crypto.randomUUID() : Date.now().toString(36) + Math.random().toString(36).slice(2);

const KEY = 'vivah-admin-key';
const adminKey = () => { try { return sessionStorage.getItem(KEY) || ''; } catch { return ''; } };
// headers for calls the API makes on the media manager's behalf (e.g. the Blob upload token)
export const adminHeaders = () => ({'x-client-id':CLIENT_ID, ...(adminKey() ? {'x-admin-key':adminKey()} : {})});

export class ApiError extends Error {
  constructor(message, status) { super(message); this.status = status; }
}

export async function api(path, {method = 'GET', body, admin = false, form} = {}) {
  const headers = {'x-client-id':CLIENT_ID};
  if (admin && adminKey()) headers['x-admin-key'] = adminKey();
  if (body !== undefined) headers['content-type'] = 'application/json';
  const res = await fetch('/api' + path, {method, headers, body:form || (body !== undefined ? JSON.stringify(body) : undefined), cache:'no-store'});
  const data = await res.json().catch(() => ({}));
  if (res.status === 401 && admin) {
    // the server has ADMIN_KEY set: ask once, keep it for this browser tab
    const k = window.prompt('Media manager key:');
    if (k) { try { sessionStorage.setItem(KEY, k.trim()); } catch {} return api(path, {method, body, admin, form}); }
  }
  if (!res.ok) throw new ApiError(data.error || `Request failed (${res.status})`, res.status);
  return data;
}

// upload with progress (fetch can't report upload progress)
export function upload(path, form, onProgress) {
  return new Promise((ok, no) => {
    const x = new XMLHttpRequest();
    x.open('POST', '/api' + path);
    x.setRequestHeader('x-client-id', CLIENT_ID);
    if (adminKey()) x.setRequestHeader('x-admin-key', adminKey());
    x.upload.onprogress = e => e.lengthComputable && onProgress && onProgress(e.loaded / e.total);
    x.onload = () => {
      let d = {}; try { d = JSON.parse(x.responseText); } catch {}
      x.status < 300 ? ok(d) : no(new ApiError(d.error || `Upload failed (${x.status})`, x.status));
    };
    x.onerror = () => no(new ApiError('Upload failed — is the API running?', 0));
    x.send(form);
  });
}

// live updates from the server: fn() runs when another tab or visitor saved something
export function onChange(fn) {
  if (typeof EventSource === 'undefined') return () => {};
  const es = new EventSource('/api/events');
  es.onmessage = e => {
    let m = {}; try { m = JSON.parse(e.data); } catch {}
    if (m.type === 'changed' && m.source !== CLIENT_ID) fn(m);
  };
  return () => es.close();
}
