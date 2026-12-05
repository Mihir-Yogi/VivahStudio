/* One-time clean-up of the demo content the first versions of the site started with:
   - 8 sample films hosted elsewhere (ids sample-1 … sample-8, never uploaded by the studio)
   - made-up calendar entries ("Sharma wedding", "Studio holiday" …) on fixed days of the month
   It runs once per database (then remembers it did), and only removes entries that match the
   demo exactly — the studio's own uploads, bookings, requests and reviews are never touched. */

const isDemoMedia = m => /^sample-\d+$/.test(m.id || '') && !m.blob && !m.file && /\.r2\.dev\//.test(m.url || '');

// label → day of the month it was placed on
const DEMO_FULL = {'Sharma wedding':6, 'Mehta reception':13, 'Mehta wedding':14, 'Baby shower — Kapoor':20,
  'Iyer wedding':3, 'Engagement — Rao':10, 'Gupta wedding':17, 'Gupta reception':18, 'Baby shower — Das':24, 'Verma wedding':7};
const DEMO_PREWEDDING_DAYS = [27, 14]; // "Pre-wedding shoot"
const DEMO_HALF = {'Haldi — Joshi':[11, '08:00', '13:00'], 'Maternity shoot':[18, '16:00', '20:00'],
  'Birthday — Sen':[12, '10:00', '14:00'], 'Mehendi — Bose':[21, '15:00', '21:00']};
const DEMO_LEAVE = {'Studio holiday':[24, 25, 1], 'Team leave':[21]};

const dayOf = k => Number(String(k).slice(8, 10));
const slotList = v => !v ? [] : typeof v === 'string' ? [{label:v, full:true}] : Array.isArray(v) ? v : [v];

function isDemoSlot(s, day) {
  if (!s) return false;
  if (s.full || typeof s === 'string') {
    const label = typeof s === 'string' ? s : s.label;
    return DEMO_FULL[label] === day || (label === 'Pre-wedding shoot' && DEMO_PREWEDDING_DAYS.includes(day));
  }
  const h = DEMO_HALF[s.label];
  return !!h && h[0] === day && h[1] === s.from && h[2] === s.to;
}

export async function removeDemo(store) {
  if (await store.getMeta('demoRemoved')) return;

  const demo = (await store.listMedia()).filter(isDemoMedia).map(m => m.id);
  for (const id of demo) await store.deleteMedia(id);
  if (demo.length) {
    const featured = (await store.getMeta('featured')) || [];
    await store.setMeta('featured', featured.map(id => demo.includes(id) ? null : id));
  }

  const cal = await store.getMeta('calendar');
  if (cal) {
    const booked = {}, leave = {};
    for (const [k, v] of Object.entries(cal.booked || {})) {
      const keep = slotList(v).filter(s => !isDemoSlot(s, dayOf(k)));
      if (keep.length) booked[k] = keep;
    }
    for (const [k, label] of Object.entries(cal.leave || {})) if (!(DEMO_LEAVE[label] || []).includes(dayOf(k))) leave[k] = label;
    await store.setMeta('calendar', {...cal, v:2, booked, leave});
  }

  await store.setMeta('demoRemoved', true);
  if (demo.length || cal) console.log(`Demo content removed: ${demo.length} sample films${cal ? ' and the sample calendar entries' : ''}.`);
}
