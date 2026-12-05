'use client';
/* His edited films on YouTube, inside the photographer's section. Each shows YouTube's
   picture of the film; tapping it plays the film right here (YouTube's privacy-friendly
   player, which sets no cookies until the film plays). Added in the admin → Contact tab. */
import {useState} from 'react';
import {youtubeThumb} from '@vivah/shared';

const FIRST = 6;

export default function Films({videos = [], channel = ''}) {
  const [playing, setPlaying] = useState('');
  const [all, setAll] = useState(false);
  if (!videos.length) return null;
  const shown = all ? videos : videos.slice(0, FIRST);
  return (
    <div className="ar-films ar-in">
      <div className="ar-films-head">
        <div>
          <p className="g-kick">FILMS · ON YOUTUBE</p>
          <h3>Watch the films</h3>
        </div>
        {channel && <a className="ar-yt" href={channel} target="_blank" rel="noopener noreferrer">MORE ON YOUTUBE ↗</a>}
      </div>
      <div className="ar-film-grid">
        {shown.map(v => (
          <figure className="ar-film" key={v.id}>
            <div className="ar-film-box">
              {playing === v.id ? (
                <iframe src={`https://www.youtube-nocookie.com/embed/${v.id}?autoplay=1&rel=0&playsinline=1`} title={v.title || 'Film'}
                  allow="autoplay; encrypted-media; picture-in-picture; fullscreen" allowFullScreen referrerPolicy="strict-origin-when-cross-origin" />
              ) : (
                <button type="button" onClick={() => setPlaying(v.id)} aria-label={`Play ${v.title || 'film'}`}>
                  <img src={youtubeThumb(v.id)} alt="" loading="lazy" decoding="async" />
                  <span className="ar-play" aria-hidden="true"><svg viewBox="0 0 24 24"><path d="M8 5.5v13l11-6.500z" /></svg></span>
                </button>
              )}
            </div>
            {v.title && <figcaption>{v.title}</figcaption>}
          </figure>
        ))}
      </div>
      {videos.length > FIRST && !all && <button className="pill ar-more" type="button" onClick={() => setAll(true)}>SHOW ALL {videos.length} FILMS</button>}
    </div>
  );
}
