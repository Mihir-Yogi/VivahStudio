/* Header for the website's inner pages (privacy policy…): logo home, the main sections and the light/dark switch. */
import ThemeToggle from './ThemeToggle';
const LOGO = <svg viewBox="0 0 22 18" aria-hidden="true"><path d="M11 0l11 18h-6.200L11 9.600 6.200 18H0z" /></svg>;

export default function PageHeader() {
  return (
    <header className="pg-head">
      <a className="logo" href="/">{LOGO}VIVAH</a>
      <nav aria-label="Main">
        <a href="/#gallery">Portfolio</a>
        <a href="/#artist">The artist</a>
        <a href="/#reviews">Reviews</a>
        <a href="/#artist">Contact</a>
        <a href="/#booking" className="pg-cta">Book a date</a>
        <ThemeToggle />
      </nav>
    </header>
  );
}

// "Home › Page" trail, shown above the page title (the same trail is given to search engines)
export function Breadcrumbs({trail}) {
  return (
    <nav className="crumbs" aria-label="Breadcrumb">
      <ol>
        {trail.map((t, i) => (
          <li key={t.path}>{i < trail.length - 1 ? <a href={t.path}>{t.name}</a> : <span aria-current="page">{t.name}</span>}</li>
        ))}
      </ol>
    </nav>
  );
}
