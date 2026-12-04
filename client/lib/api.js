/* Talking to the Express API (proxied by Next on the same origin: /api/...). */

// each open tab has its own id; the server names it on change events so a tab
// can ignore the echo of its own saves (like BroadcastChannel never echoes)
export const CLIENT_ID = typeof crypto !== 'undefined' && crypto.randomUUID
  ? crypto.randomUUID() : Date.now().toString(36) + Math.random().toString(36).slice(2);

// the admin's signed pass from /api/auth/login: kept for this tab, or on this device when
// "keep me signed in" is ticked. It ends by itself; the password itself is never stored.
const PASS = 'vivah-admin-pass';
const stores = () => { try { return [sessionStorage, localStorage]; } catch { return []; } };
export function adminPass() {
  for (const st of stores()) {
    try { const p = JSON.parse(st.getItem(PASS) || 'null'); if (p && p.expires > Date.now()) return p.token; st.removeItem(PASS); } catch {}
  }
  return '';
}
export function setAdminPass(pass, remember) {
  clearAdminPass();
  if (pass && pass.token) try { (remember ? localStorage : sessionStorage).setItem(PASS, JSON.stringify(pass)); } catch {}
}
export function clearAdminPass() { for (const st of stores()) try { st.removeItem(PASS); } catch {} }
// headers for calls the API makes on the admin's behalf (e.g. the Blob upload token)
export const adminHeaders = () => ({'x-client-id':CLIENT_ID, ...(adminPass() ? {'x-admin-token':adminPass()} : {})});
// the pass ran out or was refused: the admin page shows its sign-in screen again
const signedOut = () => window.dispatchEvent(new Event('vivah-admin-signed-out'));

export class ApiError extends Error {
  constructor(message, status) { super(message); this.status = status; }
}

export async function api(path, {method = 'GET', body, admin = false, form} = {}) {
  const headers = {'x-client-id':CLIENT_ID};
  if (admin && adminPass()) headers['x-admin-token'] = adminPass();
  if (body !== undefined) headers['content-type'] = 'application/json';
  const res = await fetch('/api' + path, {method, headers, body:form || (body !== undefined ? JSON.stringify(body) : undefined), cache:'no-store'});
  const data = await res.json().catch(() => ({}));
  if (res.status === 401 && admin) { clearAdminPass(); signedOut(); }
  if (!res.ok) throw new ApiError(data.error || `Request failed (${res.status})`, res.status);
  return data;
}

// upload with progress (fetch can't report upload progress)
export function upload(path, form, onProgress) {
  return new Promise((ok, no) => {
    const x = new XMLHttpRequest();
    x.open('POST', '/api' + path);
    x.setRequestHeader('x-client-id', CLIENT_ID);
    if (adminPass()) x.setRequestHeader('x-admin-token', adminPass());
    x.upload.onprogress = e => e.lengthComputable && onProgress && onProgress(e.loaded / e.total);
    x.onload = () => {
      let d = {}; try { d = JSON.parse(x.responseText); } catch {}
      if (x.status === 401) { clearAdminPass(); signedOut(); }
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
