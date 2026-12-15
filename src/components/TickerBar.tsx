"use client";

import { useLayoutEffect, useRef, useState } from "react";
import type { TickerStyle } from "@/lib/ticker";

function Separator() {
  return (
    <span aria-hidden className="mx-[1.6cqw] flex shrink-0 items-center gap-[0.35em] text-amber-400">
      <span className="h-px w-[0.9em] bg-amber-400/50" />
      <span className="h-[0.55em] w-[0.55em] rotate-45 bg-amber-400" />
      <span className="h-px w-[0.9em] bg-amber-400/50" />
    </span>
  );
}

/**
 * Teks berjalan tanpa jeda. Satu urutan kalimat diulang sampai selebar kontainer,
 * lalu seluruh grup digandakan dan digeser tepat 50%, sehingga putaran mulus.
 * Ukuran font dan kecepatan memakai satuan cqw (lebar kontainer), jadi proporsinya
 * sama di layar TV dan pratinjau admin. Induk harus punya container-type.
 */
export default function TickerBar({ items, style }: { items: string[]; style: TickerStyle }) {
  const root = useRef<HTMLDivElement>(null);
  const unit = useRef<HTMLDivElement>(null);
  const [reps, setReps] = useState(1);
  const [duration, setDuration] = useState(40);
  const key = items.join("\n");

  useLayoutEffect(() => {
    const measure = () => {
      const r = root.current;
      const u = unit.current;
      if (!r || !u || r.clientWidth === 0 || u.offsetWidth === 0) return;
      const n = Math.max(1, Math.ceil(r.clientWidth / u.offsetWidth));
      setReps(n);
      const groupCqw = ((u.offsetWidth * n) / r.clientWidth) * 100;
      setDuration(Math.max(5, groupCqw / style.speed));
    };
    measure();
    const ro = new ResizeObserver(measure);
    if (root.current) ro.observe(root.current);
    return () => ro.disconnect();
  }, [key, style.fontSize, style.speed]);

  const group = (hidden: boolean) => (
    <div className="flex shrink-0 items-center" aria-hidden={hidden || undefined}>
      {Array.from({ length: reps }, (_, n) => (
        <div key={n} ref={!hidden && n === 0 ? unit : undefined} className="flex shrink-0 items-center">
          {items.map((t, i) => (
            <span key={i} className="flex items-center">
              <span>{t}</span>
              <Separator />
            </span>
          ))}
        </div>
      ))}
    </div>
  );

  return (
    <div ref={root} className="relative min-w-0 flex-1 overflow-hidden">
      <div
        className="ticker-track flex w-max items-center whitespace-nowrap py-[1cqw]"
        style={{ fontSize: `${style.fontSize}cqw`, animationDuration: `${duration}s` }}
      >
        {group(false)}
        {group(true)}
      </div>
    </div>
  );
}
