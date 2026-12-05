/* The "back to top" button: a small round button, bottom right, that appears once the
   visitor has scrolled past the first screen. lib/site/anchors.js shows it and scrolls. */
export default function ToTop() {
  return (
    <a className="to-top" id="toTop" href="#" aria-label="Back to top" title="Back to top" tabIndex={-1}>
      <svg viewBox="0 0 16 16" aria-hidden="true"><path d="M8 13V3.5M3.5 8 8 3.5 12.5 8" /></svg>
    </a>
  );
}
