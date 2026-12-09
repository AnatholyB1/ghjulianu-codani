'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { usePathname } from 'next/navigation';
import { setCategoryNavInterceptor, type CategoryNavRequest } from '@/app/portfolio/categoryNav';
import type { TransitionConfig } from '@/lib/siteSettings';
import './categoryTransition.css';

/*
  Category transition (HOME-01, contract 16-DESIGN-CONTRACT section 1): the entry effect of the site
  (IntroAnimation) condensed to 1.28 s. Three vertical strips show 3 photos of the DESTINATION category: strip 1
  rises, strip 2 falls, strip 3 rises (70 ms apart). They cover the page, the route changes while covered, then each
  strip keeps its direction and uncovers the new grid. The portfolio layout persists, so this overlay is not
  unmounted by the navigation.

  t = 0     strips in (440 ms, expo out, 0/70/140 ms)
  t = 580   screen covered: name of the category fades in, onCovered -> router.push (via navigateToCategory)
  t >= 700  strips out (440 ms, expo in, 700/770/840 ms) as soon as the new route is rendered; forced at 1180 ms
  t = 1280  overlay removed (hard guard at 1800 ms)
*/
export const CT = {
  COVERED: 580,
  EXIT_AT: 700,
  EXIT_FORCED: 1180,
  EXIT_SPAN: 580,   // 2 x 70 ms stagger + 440 ms
  GUARD: 1800,
  PRELOAD_BUDGET: 400,
} as const;

/** Strips are a third of the screen wide: a 640 px optimised variant (q=75: the only quality Next 16 allows by default) is plenty and much lighter than the original. */
function stripUrl(src: string): string {
  return `/_next/image?url=${encodeURIComponent(src)}&w=640&q=75`;
}

const ready = new Map<string, Promise<boolean>>();
const done = new Set<string>();

function preloadOne(src: string): Promise<boolean> {
  const hit = ready.get(src);
  if (hit) return hit;
  const p = new Promise<boolean>((resolve) => {
    const img = new window.Image();
    img.decoding = 'async';
    img.onload = () => {
      // decode() makes the first paint of the strip free of a decode hitch.
      (img.decode ? img.decode() : Promise.resolve()).then(() => { done.add(src); resolve(true); }, () => { done.add(src); resolve(true); });
    };
    img.onerror = () => { ready.delete(src); resolve(false); };
    img.src = stripUrl(src);
  });
  ready.set(src, p);
  return p;
}

export function preloadSrcs(srcs: string[]): Promise<boolean> {
  return Promise.all(srcs.map(preloadOne)).then((r) => r.every(Boolean));
}

const allDone = (srcs: string[]) => srcs.every((s) => done.has(s));
const wait = (ms: number) => new Promise<false>((r) => setTimeout(() => r(false), ms));

interface Run {
  key: number;
  name: string;
  srcs: string[];
  go: () => void;
}

export default function CategoryTransitionProvider({
  config,
  children,
}: {
  config: TransitionConfig;
  children: React.ReactNode;
}) {
  const pathname = usePathname();
  const [run, setRun] = useState<Run | null>(null);
  const busy = useRef(false);
  const seq = useRef(0);
  const cfg = useRef(config);
  const path = useRef(pathname);
  useEffect(() => { cfg.current = config; path.current = pathname; });

  const start = useCallback((req: CategoryNavRequest) => {
    const cat = cfg.current.categories[req.slug];
    // Re-checked here: a previous run may have started while we were waiting for the images.
    if (!cat) { busy.current = false; req.go(); return; }
    seq.current += 1;
    setRun({ key: seq.current, name: cat.name.toLocaleUpperCase('fr'), srcs: cat.srcs, go: req.go });
  }, []);

  useEffect(() => {
    return setCategoryNavInterceptor((req) => {
      const c = cfg.current;
      if (!c.enabled) return false;
      // A transition is already running (or about to): swallow the extra click, never a second navigation.
      if (busy.current) return true;
      const cat = c.categories[req.slug];
      if (!cat) return false;
      if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return false;
      let current = path.current;
      try { current = decodeURIComponent(current); } catch { /* keep raw */ }
      let target = req.href;
      try { target = decodeURIComponent(target); } catch { /* keep raw */ }
      if (current === target) return false;

      busy.current = true;
      if (allDone(cat.srcs)) { start(req); return true; }
      // Images not decoded yet: give them 400 ms from the click, otherwise navigate without transition (D-05).
      void Promise.race([preloadSrcs(cat.srcs), wait(CT.PRELOAD_BUDGET)]).then((ok) => {
        if (ok) start(req);
        else { busy.current = false; req.go(); }
      });
      return true;
    });
  }, [start]);

  // Preload on hover / focus of a category link and when the selector opens (D-05).
  useEffect(() => {
    if (!config.enabled) return;
    const byHref = new Map(Object.values(config.categories).map((c) => [c.href, c.srcs]));
    const all = () => { for (const c of Object.values(config.categories)) void preloadSrcs(c.srcs); };
    const onOver = (e: Event) => {
      const t = e.target as Element | null;
      const a = t?.closest?.('.cs a[href]') as HTMLAnchorElement | null;
      if (a) {
        const srcs = byHref.get(a.getAttribute('href') ?? '');
        if (srcs) void preloadSrcs(srcs);
        return;
      }
      if (t?.closest?.('.cs')) all();
    };
    document.addEventListener('pointerover', onOver);
    document.addEventListener('focusin', onOver);
    document.addEventListener('click', onOver);
    return () => {
      document.removeEventListener('pointerover', onOver);
      document.removeEventListener('focusin', onOver);
      document.removeEventListener('click', onOver);
    };
  }, [config]);

  const finish = useCallback(() => {
    busy.current = false;
    setRun(null);
  }, []);

  return (
    <>
      {children}
      {run && <Overlay key={run.key} run={run} pathname={pathname} onDone={finish} />}
    </>
  );
}

function Overlay({ run, pathname, onDone }: { run: Run; pathname: string; onDone: () => void }) {
  const [phase, setPhase] = useState<'enter' | 'exit'>('enter');
  const t0 = useRef(0);
  const covered = useRef(false);
  const routeReady = useRef(false);
  const coveredPath = useRef('');
  const exiting = useRef(false);
  const pathRef = useRef(pathname);
  const timers = useRef<ReturnType<typeof setTimeout>[]>([]);
  const goRef = useRef(run.go);
  const doneRef = useRef(onDone);
  useEffect(() => { pathRef.current = pathname; goRef.current = run.go; doneRef.current = onDone; });

  const tryExit = useCallback((force: boolean) => {
    if (exiting.current || !covered.current) return;
    if (performance.now() - t0.current < CT.EXIT_AT) return;
    if (!routeReady.current && !force) return;
    exiting.current = true;
    setPhase('exit');
    const left = Math.max(0, Math.min(CT.EXIT_SPAN + 20, CT.GUARD - (performance.now() - t0.current)));
    timers.current.push(setTimeout(() => doneRef.current(), left));
  }, []);

  useEffect(() => {
    t0.current = performance.now();
    const at = (ms: number, fn: () => void) => timers.current.push(setTimeout(fn, ms));
    at(CT.COVERED, () => {
      covered.current = true;
      coveredPath.current = pathRef.current;
      goRef.current();
    });
    at(CT.EXIT_AT, () => tryExit(false));
    at(CT.EXIT_FORCED, () => tryExit(true));
    at(CT.GUARD, () => doneRef.current());
    const ts = timers.current;
    return () => { ts.forEach(clearTimeout); };
  }, [tryExit]);

  // The new route is rendered once the pathname of the (persistent) layout changed.
  useEffect(() => {
    if (covered.current && pathname !== coveredPath.current) {
      routeReady.current = true;
      tryExit(false);
    }
  }, [pathname, tryExit]);

  return (
    <div className="ct" data-phase={phase} aria-hidden="true">
      {run.srcs.map((src, i) => (
        <div key={i} className={`strip s${i + 1}`}>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={stripUrl(src)} alt="" decoding="async" draggable={false} />
        </div>
      ))}
      <p className="ct-name">{run.name}</p>
    </div>
  );
}
