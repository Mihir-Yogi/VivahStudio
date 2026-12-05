/* The two typefaces, served from the website itself (downloaded once at build time),
   so the first paint doesn't wait for Google's font service. The CSS uses them as
   var(--f-sans) and var(--f-mono). */
import {Inter_Tight, IBM_Plex_Mono} from 'next/font/google';

const sans = Inter_Tight({subsets: ['latin'], weight: ['400', '500', '600'], display: 'swap', variable: '--f-sans'});
const mono = IBM_Plex_Mono({subsets: ['latin'], weight: ['400', '500'], display: 'swap', variable: '--f-mono'});

export const fontVars = `${sans.variable} ${mono.variable}`;
