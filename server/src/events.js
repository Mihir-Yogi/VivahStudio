/* Live updates (Server-Sent Events). Replaces the browser-only BroadcastChannel:
   when the media manager or a visitor saves something, every other open page hears
   "changed" and refreshes. The tab that made the change is named in `source`,
   so it can ignore its own echo. */
const clients = new Set();

export function eventsHandler(req, res) {
  res.set({'Content-Type':'text/event-stream', 'Cache-Control':'no-cache, no-transform', Connection:'keep-alive', 'X-Accel-Buffering':'no'});
  res.flushHeaders();
  res.write('retry: 3000\n\n');
  clients.add(res);
  const ping = setInterval(() => res.write(': ping\n\n'), 25000);
  req.on('close', () => { clearInterval(ping); clients.delete(res); });
}

export function broadcast(source = '', scope = 'media') {
  const msg = `data: ${JSON.stringify({type:'changed', scope, source:String(source).slice(0, 64)})}\n\n`;
  for (const res of clients) res.write(msg);
}
