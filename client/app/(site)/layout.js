import './site.css';

export const metadata = {
  title: 'Vivah — The Art of Capturing Every Emotion.',
  description: "VIVAH Studio captures weddings, baby showers and life's most precious celebrations through timeless photography and cinematic films. Explore our work.",
};
export const viewport = {width: 'device-width', initialScale: 1};

export default function SiteLayout({children}) {
  return (
    <html lang="en">
      <head>
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="" />
        <link href="https://fonts.googleapis.com/css2?family=IBM+Plex+Mono:wght@400;500&family=Inter+Tight:wght@400;500;600&display=swap" rel="stylesheet" />
        {/* the first camera frame starts downloading straight away */}
        <link rel="preload" as="image" href="/dslr/f001.webp?v=2" media="(min-width: 700px)" />
        <link rel="preload" as="image" href="/dslr/m/f001.webp?v=2" media="(max-width: 699px)" />
      </head>
      <body>{children}</body>
    </html>
  );
}
