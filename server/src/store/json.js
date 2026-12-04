/* JSON-file store: used when no MONGODB_URI is set, so the API works with zero setup.
   Everything lives in one file; writes go through a queue and replace the file atomically. */
import fs from 'node:fs/promises';
import path from 'node:path';

export function jsonStore(file) {
  let data = null, queue = Promise.resolve();
  const clone = x => (x === undefined || x === null ? x : structuredClone(x));

  async function load() {
    if (data) return data;
    try { data = JSON.parse(await fs.readFile(file, 'utf8')); }
    catch (e) { if (e.code !== 'ENOENT') throw e; data = {}; }
    data.media ||= []; data.requests ||= []; data.meta ||= {};
    return data;
  }
  function save() {
    const snapshot = JSON.stringify(data, null, 1);
    queue = queue.then(async () => {
      await fs.mkdir(path.dirname(file), {recursive:true});
      const tmp = file + '.tmp';
      await fs.writeFile(tmp, snapshot);
      await fs.rename(tmp, file);
    });
    return queue;
  }
  const find = (list, id) => list.find(x => x.id === id);

  return {
    kind:'json',
    async init() { await load(); },

    async listMedia() { return clone((await load()).media).sort((a, b) => a.order - b.order); },
    async getMedia(id) { return clone(find((await load()).media, id)) || null; },
    async insertMedia(it) { (await load()).media.push(clone(it)); await save(); return clone(it); },
    async updateMedia(id, patch) {
      const m = find((await load()).media, id); if (!m) return null;
      Object.assign(m, patch); await save(); return clone(m);
    },
    async deleteMedia(id) {
      const d = await load(), i = d.media.findIndex(x => x.id === id); if (i < 0) return null;
      const [m] = d.media.splice(i, 1); await save(); return m;
    },
    async setOrder(ids) {
      const d = await load(), pos = new Map(ids.map((id, i) => [id, i]));
      d.media.forEach(m => { if (pos.has(m.id)) m.order = pos.get(m.id); });
      await save();
    },

    async getMeta(k) { const v = (await load()).meta[k]; return v === undefined ? null : clone(v); },
    async setMeta(k, v) { (await load()).meta[k] = clone(v); await save(); },

    async listRequests() { return clone((await load()).requests); },
    async insertRequest(r) { (await load()).requests.push(clone(r)); await save(); return clone(r); },
    async updateRequest(id, patch) {
      const r = find((await load()).requests, id); if (!r) return null;
      Object.assign(r, patch); await save(); return clone(r);
    },
    async deleteRequest(id) {
      const d = await load(), i = d.requests.findIndex(x => x.id === id); if (i < 0) return false;
      d.requests.splice(i, 1); await save(); return true;
    },

    async clearAll() { await load(); data = {media:[], requests:[], meta:{}}; await save(); },
  };
}
