'use client';

import { useRouter } from 'next/navigation';
import type { MouseEvent, ReactNode } from 'react';

/** Klick auf eine freie Stelle öffnet einen neuen Termin mit dieser Uhrzeit. Ohne Maus geht es über „Neuer Termin“. */
export default function Column({ base, date, person, first, step, children }: { base: string; date: string; person: number; first: number; step: number; children: ReactNode }) {
  const router = useRouter();
  const open = (e: MouseEvent<HTMLDivElement>) => {
    if ((e.target as HTMLElement).closest('a')) return;
    const box = e.currentTarget.getBoundingClientRect();
    const px = Number.parseFloat(getComputedStyle(e.currentTarget).getPropertyValue('--px'));
    const grid = Math.max(step, 15);
    const minutes = first + Math.floor((e.clientY - box.top) / px / grid) * grid;
    router.push(`${base}&new=${date}_${minutes}_${person}`, { scroll: false });
  };
  return <div className="cal-col" onClick={open}>{children}</div>;
}
