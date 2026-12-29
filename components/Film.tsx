"use client";
/* eslint-disable @next/next/no-img-element */
import { useCallback, useEffect, useRef, useState } from "react";
import gsap from "gsap";
import Lenis from "lenis";
import Icone from "@/components/Icone";
import { apropos, projects, services, site } from "@/lib/content";
import type { SpiralScene } from "@/lib/scene";
import { T, focusAt, phaseAt, type Phase } from "@/lib/timeline";

const CUES = ["Silence…", "Créativité…", "Ça compose!"];
const slugIndex = () => {
  const s = new URLSearchParams(location.search).get("projet");
  const i = projects.findIndex((p) => p.slug === s);
  return i < 0 ? null : i;
};

export default function Film() {
  const canvas = useRef<HTMLCanvasElement>(null);
  const cursor = useRef<HTMLDivElement>(null);
  const loader = useRef<HTMLDivElement>(null);
  const bio = useRef<HTMLDivElement>(null);
  const scene = useRef<SpiralScene | null>(null);
  const lenis = useRef<Lenis | null>(null);
  const [phase, setPhase] = useState<Phase>("hero");
  const [focus, setFocus] = useState(0);
  const [service, setService] = useState(0);
  const [cue, setCue] = useState(0);
  const [ready, setReady] = useState(false);
  const [flat, setFlat] = useState(false); // pas de WebGL : version à plat
  const [opened, setOpened] = useState<number | null>(null);
  const [index, setIndex] = useState(false);
  const openRef = useRef<number | null>(null);

  const goTo = useCallback((s: number, immediate = false) => {
    const max = document.documentElement.scrollHeight - innerHeight;
    lenis.current?.scrollTo((s / T.total) * max, {
      immediate, force: true, duration: 2.6, easing: (t) => (t < 0.5 ? 4 * t ** 3 : 1 - (-2 * t + 2) ** 3 / 2),
    });
  }, []);

  const show = useCallback((i: number | null, push = true) => {
    openRef.current = i;
    setOpened(i); setIndex(false);
    scene.current?.open(i);
    if (push) history.pushState(null, "", i === null ? location.pathname : `?projet=${projects[i].slug}`);
  }, []);

  // On cale le film sur le projet, puis on l'ouvre
  const jumpAndShow = useCallback((i: number) => {
    goTo(T.ride + i * T.PER, true);
    requestAnimationFrame(() => requestAnimationFrame(() => show(i)));
  }, [goTo, show]);

  useEffect(() => {
    let raf = 0, dead = false;
    const reduced = matchMedia("(prefers-reduced-motion: reduce)").matches;
    const cv = canvas.current!;
    const ac = new AbortController(); const on = { signal: ac.signal };
    const timers: gsap.core.Animation[] = [];
    history.scrollRestoration = "manual"; scrollTo(0, 0);

    (async () => {
      const { SpiralScene } = await import("@/lib/scene");
      if (dead) return;
      let sc: SpiralScene;
      try {
        sc = new SpiralScene({
          canvas: cv, covers: projects.map((p) => ({ src: p.visuels[0].carte, hd: p.visuels[0].hd, ratio: p.visuels[0].w / p.visuels[0].h })),
          portrait: apropos.portrait, title: site.nom, final: site.final, words: services.map((s) => s.mot), reduced,
          onHover: (i) => cursor.current?.classList.toggle("is-card", i !== null),
        });
        scene.current = sc;
        const t0 = performance.now();
        await sc.load((n) => { if (!dead) setCue(n < 0.5 ? 0 : 1); });
        const wait = reduced ? 0 : Math.max(0, 1500 - (performance.now() - t0));
        await new Promise((r) => setTimeout(r, wait));
      } catch (err) {
        console.error(err);
        if (!dead) { setFlat(true); setReady(true); }
        return;
      }
      if (dead) return;
      setCue(2);

      const ln = new Lenis({ autoRaf: false, lerp: reduced ? 1 : 0.09, smoothWheel: !reduced });
      lenis.current = ln; ln.stop();
      let lastPhase = "", lastFocus = -1, lastService = -1;
      const loop = (t: number) => {
        raf = requestAnimationFrame(loop);
        ln.raf(t);
        const max = document.documentElement.scrollHeight - innerHeight;
        const s = max > 0 ? (ln.scroll / max) * T.total : 0;
        sc.setScroll(s); sc.frame(t);
        // si le texte « À propos » dépasse de son cadre, il défile avec le scroll
        const box = bio.current;
        if (box) box.scrollTop = (box.scrollHeight - box.clientHeight) * Math.min(1, Math.max(0, (s - T.about - 0.25) / (T.aboutEnd - T.about - 0.55)));
        const ph = phaseAt(s); if (ph !== lastPhase) setPhase((lastPhase = ph) as Phase);
        const fo = Math.min(projects.length - 1, Math.round(focusAt(Math.min(s, T.rideEnd)))); if (fo !== lastFocus) setFocus((lastFocus = fo));
        const sv = Math.min(services.length - 1, Math.max(0, Math.floor(((s - T.tunnel) / (T.tunnelEnd - T.tunnel)) * services.length)));
        if (sv !== lastService) setService((lastService = sv));
      };
      raf = requestAnimationFrame(loop);

      // L'iris s'ouvre
      const st = { r: 0 };
      timers.push(gsap.to(st, {
        r: 100, duration: reduced ? 0.01 : 1.5, delay: reduced ? 0 : 0.75, ease: "power3.inOut",
        onStart: () => sc.play(),
        onUpdate: () => loader.current?.style.setProperty("--r", `${st.r}vmax`),
        onComplete: () => {
          setReady(true); ln.start();
          const i = slugIndex(); if (i !== null) { goTo(T.ride + i * T.PER, true); requestAnimationFrame(() => requestAnimationFrame(() => show(i, false))); }
        },
      }));

      let w = innerWidth;
      addEventListener("resize", () => { if (innerWidth !== w || !matchMedia("(pointer: coarse)").matches) { w = innerWidth; sc.resize(); } }, on);

      // Pointeur : parallaxe, curseur, glisser pour faire tourner, clic pour ouvrir
      let drag: { x: number; y: number; moved: boolean } | null = null;
      const nx = (e: PointerEvent) => [(e.clientX / innerWidth) * 2 - 1, -(e.clientY / innerHeight) * 2 + 1] as const;
      addEventListener("pointermove", (e) => {
        if (e.pointerType === "touch") return;
        const [x, y] = nx(e);
        sc.setPointer(x, y, e.target === cv);
        if (cursor.current) cursor.current.style.translate = `${e.clientX}px ${e.clientY}px`;
        if (drag) {
          const dx = e.clientX - drag.x;
          if (Math.abs(dx) > 5 || drag.moved) { drag.moved = true; drag.x = e.clientX; ln.scrollTo(ln.targetScroll - dx * 3, { lerp: 0.09 }); }
        }
      }, on);
      cv.addEventListener("pointerdown", (e) => { drag = { x: e.clientX, y: e.clientY, moved: false }; }, on);
      addEventListener("pointercancel", () => { drag = null; }, on);
      addEventListener("pointerup", (e) => {
        const d = drag; drag = null;
        if (!d || d.moved || Math.hypot(e.clientX - d.x, e.clientY - d.y) > 8) return;
        if (openRef.current !== null) return show(null);
        const [x, y] = nx(e); const hit = sc.pick(x, y);
        if (hit !== null) show(hit);
      }, on);
      addEventListener("popstate", () => show(slugIndex(), false), on);
    })();

    return () => {
      dead = true; cancelAnimationFrame(raf); ac.abort(); timers.forEach((t) => t.kill());
      lenis.current?.destroy(); lenis.current = null; scene.current?.dispose(); scene.current = null;
    };
  }, [goTo, show]);

  // Tant qu'un panneau est ouvert, le film est en pause
  const modal = opened !== null || index;
  useEffect(() => {
    if (!ready) return;
    if (modal) lenis.current?.stop(); else lenis.current?.start();
    if (!modal) return;
    const key = (e: KeyboardEvent) => {
      if (e.key === "Escape") { if (index) setIndex(false); else show(null); }
      if (index || openRef.current === null) return;
      if (e.key === "ArrowRight") show((openRef.current + 1) % projects.length);
      if (e.key === "ArrowLeft") show((openRef.current + projects.length - 1) % projects.length);
    };
    addEventListener("keydown", key);
    return () => removeEventListener("keydown", key);
  }, [modal, index, ready, show]);

  if (flat) return <Flat />;
  const p = projects[focus];
  const live = (x: Phase) => ready && !modal && phase === x;

  return (
    <>
      <canvas ref={canvas} className="stage" aria-hidden="true" />
      <div className="track" style={{ height: `${(T.total + 1) * 100}vh` }} />
      <div className={`bars ${ready && (opened !== null || phase === "ride" || phase === "tunnel") ? "is-on" : ""}`} aria-hidden="true" />

      <header className={`top ${ready && !modal ? "is-on" : ""} ${phase === "fade" || phase === "end" ? "is-ink" : ""}`} inert={modal}>
        <button className="logo" onClick={() => goTo(0)}>{site.nom}</button>
        <nav aria-label="Navigation principale">
          <button onClick={() => setIndex(true)}>Projets</button>
          <button onClick={() => goTo(T.about + 0.15)}>À propos</button>
          <button onClick={() => goTo(T.total)}>Contact</button>
        </nav>
      </header>

      <main inert={modal}>
        <section className="shot hero" data-on={live("hero")} inert={!live("hero")}>
          <h1><span className="sr">{site.nom}, </span>{site.metier}</h1>
          <p>{site.accroche}<br />Faites défiler, ça tourne.</p>
        </section>

        <section className="shot ride" data-on={live("ride")} inert={!live("ride")} aria-label="Réalisations">
          <div key={focus} className="caption">
            <h2 className={p.titre.length > 11 ? "long" : undefined}>{p.titre.split(" ").map((w, i) => <span key={i} className="mask"><span style={{ animationDelay: `${i * 70}ms` }}>{w}</span></span>)}</h2>
            <p>{p.type}<br />{p.client}</p>
          </div>
          <button className="pill" onClick={() => show(focus)}>Voir le projet</button>
        </section>

        <section className="shot services" data-on={live("tunnel")} inert={!live("tunnel")} aria-label="Services">
          <h2 className="sr">{services[service].mot.replace("\n", " ")}</h2>
          <p key={service}>{services[service].texte}</p>
        </section>

        <section className="shot about" data-on={live("about")} inert={!live("about")}>
          <span className="sr" role="img" aria-label={`Portrait de ${site.nom}`} />
          <h2>{apropos.titre}</h2>
          <div ref={bio} className="bio">{apropos.texte.map((t) => <p key={t}>{t}</p>)}</div>
        </section>

        <section className="shot contact" data-on={live("end")} inert={!live("end")}>
          <h2 className="sr">{site.final.join(" ")}</h2>
          <p>{site.invitation}</p>
          <Liens />
          <Credits />
        </section>
      </main>

      {opened !== null && <Fiche key={opened} i={opened} close={() => show(null)} go={show} />}
      {index && <Index close={() => setIndex(false)} pick={jumpAndShow} />}

      <div ref={cursor} className="cursor" aria-hidden="true"><span>Voir</span></div>

      {!ready && (
        <div ref={loader} className="loader" role="status">
          <svg viewBox="-100 -100 200 200" aria-hidden="true"><path d={SPIRAL} pathLength={1} /></svg>
          <p key={cue}>{CUES[cue]}</p>
        </div>
      )}
    </>
  );
}

const SPIRAL = Array.from({ length: 241 }, (_, i) => {
  const a = (i / 40) * Math.PI * 2, r = 4 + i * 0.38;
  return `${i ? "L" : "M"}${(Math.cos(a) * r).toFixed(2)} ${(Math.sin(a) * r).toFixed(2)}`;
}).join("");

function Fiche({ i, close, go }: { i: number; close: () => void; go: (i: number) => void }) {
  const p = projects[i], n = projects.length;
  const btn = useRef<HTMLButtonElement>(null);
  useEffect(() => { btn.current?.focus({ preventScroll: true }); }, []);
  return (
    <div className="fiche" role="dialog" aria-modal="true" aria-label={p.titre} data-lenis-prevent>
      <button ref={btn} className="pill close" onClick={close}>Fermer</button>
      <h2>{p.titre}</h2>
      <p className="meta">{p.type}, {p.client}</p>
      <p className="blurb">{p.texte}</p>
      <a className="original" href={p.visuels[0].original} target="_blank" rel="noreferrer">Voir l’original en {p.visuels[0].w} × {p.visuels[0].h}</a>
      {p.visuels.slice(1).map((v, k) => (
        <a key={v.hd} href={v.original} target="_blank" rel="noreferrer"><img src={v.hd} width={v.w} height={v.h} alt={`${p.titre}, visuel ${k + 2}`} /></a>
      ))}
      <div className="pager">
        <button onClick={() => go((i + n - 1) % n)}>Précédent</button>
        <button onClick={() => go((i + 1) % n)}>Suivant : {projects[(i + 1) % n].titre}</button>
      </div>
    </div>
  );
}

function Index({ close, pick }: { close: () => void; pick: (i: number) => void }) {
  const [h, setH] = useState(0);
  const btn = useRef<HTMLButtonElement>(null);
  useEffect(() => { btn.current?.focus({ preventScroll: true }); }, []);
  return (
    <div className="index" role="dialog" aria-modal="true" aria-label="Tous les projets" data-lenis-prevent>
      <button ref={btn} className="pill close" onClick={close}>Fermer</button>
      <ul>
        {projects.map((p, i) => (
          <li key={p.slug} style={{ animationDelay: `${i * 35}ms` }}>
            <button onClick={() => pick(i)} onPointerEnter={() => setH(i)} onFocus={() => setH(i)}>
              <b>{p.titre}</b><span>{p.type}</span>
            </button>
          </li>
        ))}
      </ul>
      <img key={h} src={projects[h].visuels[0].carte} alt="" />
    </div>
  );
}

const Credits = () => <small className="credits"><span>{site.copyright}</span> <span>{site.credit}</span></small>;

function Liens() {
  return (
    <ul className="liens">
      {site.reseaux.map((r) => <li key={r.nom}><a href={r.url} target="_blank" rel="noreferrer"><Icone nom={r.nom} /><b>{r.nom}</b> <span>{r.detail}</span></a></li>)}
      {site.email && <li><a href={`mailto:${site.email}`}><Icone nom="Email" /><b>Email</b> <span>{site.email}</span></a></li>}
    </ul>
  );
}

/** Version sans WebGL : tout le contenu, à plat. */
function Flat() {
  return (
    <main className="flat">
      <h1>{site.nom}</h1><p>{site.metier}. {site.accroche}</p>
      <div className="grid">
        {projects.map((p) => (
          <article key={p.slug}><img src={p.visuels[0].carte} alt={p.titre} /><h2>{p.titre}</h2><p>{p.type}, {p.client}</p><p>{p.texte}</p></article>
        ))}
      </div>
      <img src={apropos.portrait} alt={`Portrait de ${site.nom}`} width={420} />
      <h2>{apropos.titre}</h2>{apropos.texte.map((t) => <p key={t}>{t}</p>)}
      <h2>{site.invitation}</h2><Liens /><Credits />
    </main>
  );
}
