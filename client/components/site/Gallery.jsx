/* Gallery section. Filters, works and the LOAD MORE / CLOSE GALLERY buttons are
   driven by lib/site/gallery.js. */
export default function Gallery() {
  return (
    <section id="gallery">
      <div className="g-head">
        <div>
          <p className="g-kick">VIVAH STUDIO — GALLERY <span id="gcount" /></p>
          <h2>Every frame,<br />a feeling.</h2>
        </div>
        <nav className="g-filters" id="filters" />
      </div>
      <div className="g-grid" id="ggrid" />
      <div className="g-foot">
        <span id="gshown" />
        <button className="pill" id="more">LOAD MORE <span>+</span></button>
        <button className="pill" id="gclose" hidden>CLOSE GALLERY <span>✕</span></button>
      </div>
    </section>
  );
}
