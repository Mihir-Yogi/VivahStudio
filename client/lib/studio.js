/* =====================================================================
   STUDIO DETAILS shown in the website's footer.
   Fill in what you want visitors to see; anything left empty ('') is
   simply not shown. Save the file and the footer updates.
   ===================================================================== */
export const STUDIO = {
  name: 'VIVAH Studio',
  tagline: 'Timeless photography and cinematic films for weddings, baby showers and life’s most precious celebrations.',
  city: '',          // e.g. 'Ahmedabad, India'
  email: '',         // e.g. 'hello@vivahstudio.in'
  phone: '',         // e.g. '+91 98765 43210'
  whatsapp: '',      // number with country code, digits only, e.g. '919876543210'
  instagram: '',     // handle without @, e.g. 'vivahstudio'
  youtube: '',       // full channel address, e.g. 'https://youtube.com/@vivahstudio'
};

/* THE PHOTOGRAPHER — the "artist" section.
   portrait: his head-and-shoulders photo, cut out on a transparent background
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
