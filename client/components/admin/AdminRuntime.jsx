'use client';
import {useEffect} from 'react';
import {startAdmin} from '@/lib/admin/shell';
import {startInstall} from '@/lib/admin/install';

// runs the studio admin (sign-in, tabs, and the work inside them) once the page is in the browser,
// plus the parts that let it be installed and opened as an app
export default function AdminRuntime() {
  useEffect(() => {
    const stopAdmin = startAdmin(), stopInstall = startInstall();
    return () => { stopAdmin(); stopInstall(); };
  }, []);
  return null;
}
