/* The contact icons, the way people recognise them: WhatsApp green, the Instagram
   gradient, the classic red YouTube play button; call and email stay quiet line icons.
   `uid` keeps the Instagram gradient's id unique when the icons appear twice on a page. */
export function BrandIcon({k, uid = 'a'}) {
  switch (k) {
    case 'wa': return (
      <svg viewBox="0 0 32 32" aria-hidden="true">
        <circle cx="16" cy="16" r="16" fill="#25D366" />
        <path fill="#fff" d="M16 6.800a9.200 9.200 0 0 0-7.900 13.900L6.900 25.200l4.600-1.200A9.200 9.200 0 1 0 16 6.800zm0 16.800c-1.400 0-2.800-.4-4-1.100l-.3-.2-2.700.7.7-2.600-.2-.3a7.600 7.600 0 1 1 6.500 3.500zm4.200-5.700c-.2-.1-1.400-.7-1.600-.8-.2-.1-.4-.1-.5.100l-.7.900c-.1.200-.3.200-.5.100a6.200 6.200 0 0 1-3.100-2.700c-.2-.4.200-.4.700-1.300.1-.2 0-.3 0-.4l-.7-1.700c-.2-.4-.4-.4-.5-.4h-.5a.9.9 0 0 0-.7.300 2.800 2.800 0 0 0-.9 2.100c0 1.200.9 2.400 1 2.600.1.200 1.800 2.800 4.400 3.900 1.600.7 2.300.8 3.100.6.500-.1 1.400-.6 1.600-1.100.2-.5.2-1 .1-1.100l-.4-.2z" />
      </svg>
    );
    case 'ig': return (
      <svg viewBox="0 0 32 32" aria-hidden="true">
        <defs>
          <radialGradient id={`ig-${uid}`} cx="30%" cy="107%" r="150%">
            <stop offset="0" stopColor="#fdf497" /><stop offset=".05" stopColor="#fdf497" /><stop offset=".45" stopColor="#fd5949" />
            <stop offset=".6" stopColor="#d6249f" /><stop offset=".9" stopColor="#285AEB" />
          </radialGradient>
        </defs>
        <rect width="32" height="32" rx="9" fill={`url(#ig-${uid})`} />
        <rect x="8" y="8" width="16" height="16" rx="4.800" fill="none" stroke="#fff" strokeWidth="2" />
        <circle cx="16" cy="16" r="3.900" fill="none" stroke="#fff" strokeWidth="2" />
        <circle cx="20.800" cy="11.200" r="1.200" fill="#fff" />
      </svg>
    );
    case 'yt': return (
      <svg viewBox="0 0 32 32" aria-hidden="true">
        <rect x="1" y="6" width="30" height="20" rx="6" fill="#FF0000" />
        <path d="M13 11.200v9.600l8.300-4.800z" fill="#fff" />
      </svg>
    );
    case 'call': return (
      <svg viewBox="0 0 32 32" aria-hidden="true">
        <circle cx="16" cy="16" r="15.250" fill="none" stroke="currentColor" strokeOpacity=".35" strokeWidth="1.500" />
        <path d="M11.500 9.500h3l1.500 3.800-1.900 1.100a8.300 8.300 0 0 0 3.800 3.800l1.100-1.900 3.800 1.500v3a1.500 1.500 0 0 1-1.500 1.500A12 12 0 0 1 10 11a1.500 1.500 0 0 1 1.500-1.500" fill="none" stroke="currentColor" strokeWidth="1.500" strokeLinejoin="round" />
      </svg>
    );
    case 'mail': return (
      <svg viewBox="0 0 32 32" aria-hidden="true">
        <circle cx="16" cy="16" r="15.250" fill="none" stroke="currentColor" strokeOpacity=".35" strokeWidth="1.500" />
        <rect x="9" y="11" width="14" height="10.500" rx="1.600" fill="none" stroke="currentColor" strokeWidth="1.500" />
        <path d="M9.500 12l6.500 5 6.500-5" fill="none" stroke="currentColor" strokeWidth="1.500" strokeLinejoin="round" />
      </svg>
    );
    default: return null;
  }
}
