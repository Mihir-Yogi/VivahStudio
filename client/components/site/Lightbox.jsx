export default function Lightbox() {
  return (
    <>
      <div id="lb" role="dialog" aria-modal="true" aria-label="Gallery viewer">
        <div id="lbm" />
        <button className="pill" id="lbx">CLOSE ✕</button>
        <button className="pill lba" id="lbp" aria-label="Previous">←</button>
        <button className="pill lba" id="lbnx" aria-label="Next">→</button>
        <p id="lbcap" /><p id="lbn" />
      </div>
      {/* animated GIFs decode here when ImageDecoder is missing */}
      <div id="gifs" aria-hidden="true" />
    </>
  );
}
