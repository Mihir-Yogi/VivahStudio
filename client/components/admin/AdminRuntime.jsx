'use client';
import {useEffect} from 'react';
import {startManager} from '@/lib/admin/manager';

// runs the media manager once the page is in the browser
export default function AdminRuntime() {
  useEffect(() => startManager(), []);
  return null;
}
