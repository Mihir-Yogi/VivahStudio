/* Gallery section. Filters, works and the LOAD MORE / CLOSE GALLERY buttons are
   driven by lib/site/gallery.js. The first works are also rendered here on the server
   (pictures with alt text, titles, categories) so search engines and slow phones see
   them at once; the script then takes over the grid. */
const FIRST = 12, COLS = 3;

function ServerItem({it}) {
  const pic = it.thumb || (it.type !== 'video' ? it.src : '');
  return (
    <figure className="g-item in">
      {pic ? <img src={pic} alt={`${it.title} — ${it.category} by Mahendra Yogi`} loading="lazy" decoding="async"
        {...(it.w && it.h ? {width: it.w, height: it.h} : {})} /> : <div className="g-ph" style={{aspectRatio: it.w && it.h ? `${it.w}/${it.h}` : '4/5'}} />}
      <figcaption><span>{it.title}</span><em>{(it.category || '').toUpperCase()}</em></figcaption>
    </figure>
  );
}

export default function Gallery({items = []}) {
  const first = items.slice(0, FIRST);
  const cols = Array.from({length: COLS}, (_, c) => first.filter((_, i) => i % COLS === c));
  return (
    <section id="gallery" style={items.length ? undefined : {display: 'none'}}>
      <div className="g-head">
        <div>
          <p className="g-kick">VIVAH — GALLERY <span id="gcount" /></p>
          <h2>Every frame,<br />a feeling.</h2>
        </div>
        <nav className="g-filters" id="filters" />
      </div>
      <div className="g-grid" id="ggrid">
        {cols.map((col, c) => <div className="g-col" key={c}>{col.map(it => <ServerItem key={it.id} it={it} />)}</div>)}
      </div>
      <div className="g-foot">
        <span id="gshown" />
        <button className="pill" id="more">LOAD MORE <span>+</span></button>
        <button className="pill" id="gclose" hidden>CLOSE GALLERY <span>✕</span></button>
      </div>
    </section>
  );
}
