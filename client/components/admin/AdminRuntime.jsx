'use client';
import {useEffect} from 'react';
import {startAdmin} from '@/lib/admin/shell';

// runs the studio admin (sign-in, tabs, and the work inside them) once the page is in the browser
export default function AdminRuntime() {
  useEffect(() => startAdmin(), []);
  return null;
}
