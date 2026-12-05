/* =====================================================================
   THE BRAND — name and one-line description used across the website.
   Phone, WhatsApp, email, city, Instagram, YouTube and the films are
   filled in from the admin (Contact tab), not here.
   ===================================================================== */
export const STUDIO = {
  name: 'VIVAH',
  tagline: 'Wedding and event photography and films by Mahendra Yogi — weddings, pre-weddings, baby showers and family functions.',
};

/* THE PHOTOGRAPHER — the "artist" section.
   portrait: his photo from head to thigh, camera in hand, cut out on a transparent background
   (PNG), saved in client/public. The focus box is framed for /artist.png — a
   different photo may need .ar-focus moved in site.css. Anything left empty ('') is hidden. */
export const ARTIST = {
  name: 'Mahendra Yogi',
  fullName: 'Mahendrabhai Yogi', // also given to Google, so searches for either name find him
  role: 'Wedding & event photographer',
  portrait: '/artist.png', // his photo, background removed
  signature: 'The man behind the camera.',
  bio: [
    'I’m Mahendra Yogi. I shoot weddings, pre-weddings, baby showers and family functions.',
    'For big weddings I come with my own team, and I also work regularly with other photography teams, so I know how a full wedding day runs and where to be for every important moment.',
    'Before the event we sit together and go through your timings and the family members who must be in the photos. The price is fixed and clear from the start, and you know when you will get your photos and video.',
  ],
  // small facts under the name — only fill in what is true, e.g. {value: '10+', label: 'Years behind the lens'}
  facts: [],
};
