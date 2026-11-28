import { Fragment, useEffect, useRef, useState } from 'react';
import Lenis from 'lenis';
import 'lenis/dist/lenis.css';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

const media = (q) => typeof window !== 'undefined' && window.matchMedia(q).matches;
export const reducedMotion = () => media('(prefers-reduced-motion: reduce)');
const finePointer = () => media('(hover: hover) and (pointer: fine)');

// Fades/slides children in the first time they scroll into view.
export function Reveal({ as: Tag = 'div', delay = 0, className = '', style, children, ...rest }) {
  const ref = useRef(null);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    if (reducedMotion() || !('IntersectionObserver' in window)) { el.classList.add('in'); return; }
    const io = new IntersectionObserver(([entry]) => {
      if (entry.isIntersecting) { el.classList.add('in'); io.disconnect(); }
    }, { threshold: 0.12, rootMargin: '0px 0px -40px 0px' });
    io.observe(el);
    return () => io.disconnect();
  }, []);
  return <Tag ref={ref} className={`reveal ${className}`} style={{ '--delay': `${delay}ms`, ...style }} {...rest}>{children}</Tag>;
}

// 3D tilt toward the pointer with a moving glare highlight.
export function Tilt({ as: Tag = 'div', max = 10, glare = true, className = '', children, ...rest }) {
  const ref = useRef(null);
  useEffect(() => {
    const el = ref.current;
    if (!el || reducedMotion() || !finePointer()) return;
    let raf;
    const move = (e) => {
      const r = el.getBoundingClientRect();
      const x = (e.clientX - r.left) / r.width;
      const y = (e.clientY - r.top) / r.height;
      cancelAnimationFrame(raf);
      raf = requestAnimationFrame(() => {
        el.style.setProperty('--rx', `${(0.5 - y) * max}deg`);
        el.style.setProperty('--ry', `${(x - 0.5) * max}deg`);
        el.style.setProperty('--gx', `${x * 100}%`);
        el.style.setProperty('--gy', `${y * 100}%`);
        el.classList.add('tilting');
      });
    };
    const leave = () => {
      cancelAnimationFrame(raf);
      el.classList.remove('tilting');
      el.style.setProperty('--rx', '0deg');
      el.style.setProperty('--ry', '0deg');
    };
    el.addEventListener('pointermove', move);
    el.addEventListener('pointerleave', leave);
    return () => { cancelAnimationFrame(raf); el.removeEventListener('pointermove', move); el.removeEventListener('pointerleave', leave); };
  }, [max]);
  return <Tag ref={ref} className={`tilt ${className}`} {...rest}>{children}{glare && <span className="glare" aria-hidden="true" />}</Tag>;
}

// Pulls its child toward the pointer while hovered.
export function Magnetic({ strength = 0.35, className = '', children }) {
  const ref = useRef(null);
  useEffect(() => {
    const el = ref.current;
    if (!el || reducedMotion() || !finePointer()) return;
    const move = (e) => {
      const r = el.getBoundingClientRect();
      el.style.setProperty('--mx', `${(e.clientX - r.left - r.width / 2) * strength}px`);
      el.style.setProperty('--my', `${(e.clientY - r.top - r.height / 2) * strength}px`);
      el.classList.add('pulling');
    };
    const leave = () => { el.classList.remove('pulling'); el.style.setProperty('--mx', '0px'); el.style.setProperty('--my', '0px'); };
    el.addEventListener('pointermove', move);
    el.addEventListener('pointerleave', leave);
    return () => { el.removeEventListener('pointermove', move); el.removeEventListener('pointerleave', leave); };
  }, [strength]);
  return <span ref={ref} className={`magnetic ${className}`}>{children}</span>;
}

// Counts up to `value` once visible.
export function Counter({ value, format = (n) => Math.round(n).toLocaleString('en-IN'), duration = 1600 }) {
  const ref = useRef(null);
  const [shown, setShown] = useState(reducedMotion() ? value : 0);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    if (reducedMotion()) { setShown(value); return; }
    let raf;
    const run = () => {
      const start = performance.now();
      const tick = (now) => {
        const t = Math.min(1, (now - start) / duration);
        setShown(value * (1 - Math.pow(2, -10 * t)));
        if (t < 1) raf = requestAnimationFrame(tick); else setShown(value);
      };
      raf = requestAnimationFrame(tick);
    };
    const io = new IntersectionObserver(([entry]) => { if (entry.isIntersecting) { run(); io.disconnect(); } }, { threshold: 0.4 });
    io.observe(el);
    return () => { io.disconnect(); cancelAnimationFrame(raf); };
  }, [value, duration]);
  return <span ref={ref} className="counter">{format(shown)}</span>;
}

// Headline whose words rise into place one after another.
// `parts` is a list of strings; wrap a string in an array to render it emphasised: ['Where every stay', ['feels like starlight.']]
export function SplitText({ as: Tag = 'h1', parts, className = '', delay = 0, step = 70 }) {
  let i = 0;
  const label = parts.map((p) => Array.isArray(p) ? p[0] : p).join(' ');
  const words = (text) => text.split(' ').map((w) => {
    const n = i++;
    return <span key={n} className="word"><span style={{ '--i': n, '--delay': `${delay}ms`, '--step': `${step}ms` }}>{w}</span></span>;
  }).reduce((acc, el, idx) => idx ? [...acc, ' ', el] : [el], []);
  return <Tag className={`split ${className}`} aria-label={label}>
    <span aria-hidden="true">{parts.map((p, idx) => <span key={idx}>{idx > 0 && ' '}{Array.isArray(p) ? <em>{words(p[0])}</em> : words(p)}</span>)}</span>
  </Tag>;
}

// Endless horizontal strip. Content is duplicated once for a seamless loop.
export function Marquee({ children, duration = 40, reverse = false, className = '' }) {
  return <div className={`marquee ${reverse ? 'reverse' : ''} ${className}`} style={{ '--duration': `${duration}s` }}>
    <div className="marquee-track">
      <div className="marquee-group">{children}</div>
      <div className="marquee-group" aria-hidden="true">{children}</div>
    </div>
  </div>;
}

// Moves an element at a fraction of the scroll speed.
export function useParallax(speed = 0.2) {
  const ref = useRef(null);
  useEffect(() => {
    const el = ref.current;
    if (!el || reducedMotion()) return;
    let raf;
    const update = () => { el.style.translate = `0 ${window.scrollY * speed}px`; };
    const onScroll = () => { cancelAnimationFrame(raf); raf = requestAnimationFrame(update); };
    update();
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => { cancelAnimationFrame(raf); window.removeEventListener('scroll', onScroll); };
  }, [speed]);
  return ref;
}

// Exposes the pointer position as --sx/--sy for a spotlight gradient.
export function useSpotlight() {
  const ref = useRef(null);
  useEffect(() => {
    const el = ref.current;
    if (!el || !finePointer()) return;
    const move = (e) => {
      const r = el.getBoundingClientRect();
      el.style.setProperty('--sx', `${e.clientX - r.left}px`);
      el.style.setProperty('--sy', `${e.clientY - r.top}px`);
    };
    el.addEventListener('pointermove', move);
    return () => el.removeEventListener('pointermove', move);
  }, []);
  return ref;
}

export function ScrollProgress() {
  const ref = useRef(null);
  useEffect(() => {
    let raf;
    const update = () => {
      const h = document.documentElement;
      const max = h.scrollHeight - h.clientHeight;
      if (ref.current) ref.current.style.transform = `scaleX(${max > 0 ? h.scrollTop / max : 0})`;
    };
    const on = () => { cancelAnimationFrame(raf); raf = requestAnimationFrame(update); };
    update();
    window.addEventListener('scroll', on, { passive: true });
    window.addEventListener('resize', on);
    return () => { cancelAnimationFrame(raf); window.removeEventListener('scroll', on); window.removeEventListener('resize', on); };
  }, []);
  return <div ref={ref} className="scroll-progress" aria-hidden="true" />;
}

// A dot that tracks the pointer and a trailing ring that grows over interactive elements.
export function Cursor() {
  const dot = useRef(null);
  const ring = useRef(null);
  useEffect(() => {
    if (reducedMotion() || !finePointer()) return;
    const root = document.documentElement;
    root.classList.add('has-cursor');
    let x = -100, y = -100, rx = x, ry = y, raf;
    const move = (e) => {
      x = e.clientX; y = e.clientY;
      dot.current.style.transform = `translate(${x}px, ${y}px)`;
      ring.current.classList.toggle('active', !!e.target.closest?.('a, button, input, select, label, .tilt'));
      root.classList.remove('cursor-hidden');
    };
    const hide = () => root.classList.add('cursor-hidden');
    const loop = () => {
      rx += (x - rx) * 0.18;
      ry += (y - ry) * 0.18;
      ring.current.style.transform = `translate(${rx}px, ${ry}px)`;
      raf = requestAnimationFrame(loop);
    };
    loop();
    window.addEventListener('pointermove', move);
    document.addEventListener('mouseleave', hide);
    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener('pointermove', move);
      document.removeEventListener('mouseleave', hide);
      root.classList.remove('has-cursor', 'cursor-hidden');
    };
  }, []);
  return <><div ref={dot} className="cursor-dot" aria-hidden="true" /><div ref={ring} className="cursor-ring" aria-hidden="true" /></>;
}

// Inertia scrolling, driven by GSAP's ticker so ScrollTrigger stays in sync.
let lenis = null;
export const getLenis = () => lenis;
export function SmoothScroll() {
  useEffect(() => {
    if (reducedMotion()) return;
    lenis = new Lenis({ lerp: 0.085, smoothWheel: true, wheelMultiplier: 0.9 });
    lenis.on('scroll', ScrollTrigger.update);
    const tick = (time) => lenis.raf(time * 1000);
    gsap.ticker.add(tick);
    gsap.ticker.lagSmoothing(0);
    return () => { gsap.ticker.remove(tick); lenis.destroy(); lenis = null; };
  }, []);
  return null;
}

// Per-character headline. GSAP animates the `.char` spans; without JS it is plain text.
// `parts` works like SplitText: wrap a string in an array to render it emphasised.
export function Kinetic({ as: Tag = 'h2', parts, className = '', ...rest }) {
  const label = parts.map((p) => Array.isArray(p) ? p[0] : p).join(' ');
  const chars = (text) => text.split(' ').map((w, wi, arr) => <Fragment key={wi}>
    <span className="cw">{[...w].map((c, ci) => <span key={ci} className="char">{c}</span>)}</span>{wi < arr.length - 1 && ' '}
  </Fragment>);
  return <Tag className={`kinetic ${className}`} aria-label={label} data-kinetic {...rest}>
    <span aria-hidden="true">{parts.map((p, i) => <Fragment key={i}>{i > 0 && ' '}{Array.isArray(p) ? <em>{chars(p[0])}</em> : chars(p)}</Fragment>)}</span>
  </Tag>;
}

// Fixed canvas of drifting "starlight" nodes. Nodes near the pointer are pushed
// aside and linked with faint white threads; layers drift at different scroll depths,
// and a shooting star crosses the sky every few seconds.
export function Starfield() {
  const ref = useRef(null);
  useEffect(() => {
    const canvas = ref.current;
    const ctx = canvas.getContext('2d');
    const still = reducedMotion();
    let w = 0, h = 0, stars = [], raf, scroll = window.scrollY;
    let meteor = null, nextMeteor = performance.now() + 3000;
    const tints = { white: '255,255,255', bright: '255,255,255' };
    const mouse = { x: -9999, y: -9999 };

    const resize = () => {
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      w = window.innerWidth; h = window.innerHeight;
      canvas.width = w * dpr; canvas.height = h * dpr;
      canvas.style.width = `${w}px`; canvas.style.height = `${h}px`;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      const count = Math.round(Math.min(170, (w * h) / 8000));
      stars = Array.from({ length: count }, () => ({
        x: Math.random() * w, y: Math.random() * h,
        z: Math.random() * 0.8 + 0.2,
        vx: (Math.random() - 0.5) * 0.08, vy: (Math.random() - 0.5) * 0.08,
        tw: Math.random() * Math.PI * 2,
        // White stars; a few brighter ones get a soft halo.
        hue: Math.random() < 0.75 ? 'white' : 'bright'
      }));
      if (still) draw(0);
    };

    const draw = (t) => {
      ctx.clearRect(0, 0, w, h);
      if (mouse.x > -999) {
        const g = ctx.createRadialGradient(mouse.x, mouse.y, 0, mouse.x, mouse.y, 220);
        g.addColorStop(0, 'rgba(255,255,255,0.05)');
        g.addColorStop(1, 'rgba(255,255,255,0)');
        ctx.fillStyle = g;
        ctx.fillRect(mouse.x - 220, mouse.y - 220, 440, 440);
      }
      const near = [];
      for (const s of stars) {
        if (!still) {
          s.x = (s.x + s.vx + w) % w;
          s.y = (s.y + s.vy + h) % h;
        }
        const py = (((s.y - scroll * s.z * 0.2) % h) + h) % h;
        const dx = s.x - mouse.x, dy = py - mouse.y;
        const d = Math.hypot(dx, dy) || 1;
        let x = s.x, y = py;
        if (d < 160) {
          const f = (1 - d / 160) * 22 * s.z;
          x += (dx / d) * f; y += (dy / d) * f;
          near.push({ x, y, d });
        }
        const alpha = 0.3 + 0.7 * Math.abs(Math.sin(t * 0.0008 * (0.5 + s.z) + s.tw));
        const big = s.hue !== 'white';
        ctx.fillStyle = `rgba(${tints[s.hue]},${big ? alpha : alpha * 0.8})`;
        ctx.beginPath();
        ctx.arc(x, y, s.z * (big ? 1.8 : 1.3), 0, Math.PI * 2);
        ctx.fill();
        if (big && s.z > 0.75) {
          // Soft halo on the nearest bright stars.
          ctx.fillStyle = `rgba(${tints[s.hue]},${alpha * 0.12})`;
          ctx.beginPath();
          ctx.arc(x, y, s.z * 5, 0, Math.PI * 2);
          ctx.fill();
        }
      }
      ctx.lineWidth = 0.7;
      for (let i = 0; i < near.length; i++) {
        const a = near[i];
        ctx.strokeStyle = `rgba(255,255,255,${(1 - a.d / 160) * 0.55})`;
        ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(mouse.x, mouse.y); ctx.stroke();
        for (let j = i + 1; j < near.length; j++) {
          const b = near[j];
          const dd = Math.hypot(a.x - b.x, a.y - b.y);
          if (dd < 110) {
            ctx.strokeStyle = `rgba(255,255,255,${(1 - dd / 110) * 0.3})`;
            ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y); ctx.stroke();
          }
        }
      }
    };

    const drawMeteor = (t) => {
      if (!meteor && t > nextMeteor) {
        const fromLeft = Math.random() < 0.5;
        meteor = { x: fromLeft ? Math.random() * w * 0.5 : w * (0.5 + Math.random() * 0.5), y: Math.random() * h * 0.4, vx: (fromLeft ? 1 : -1) * (7 + Math.random() * 4), vy: 3 + Math.random() * 2, life: 0 };
      }
      if (!meteor) return;
      meteor.x += meteor.vx; meteor.y += meteor.vy; meteor.life += 1;
      const tail = 14;
      const g = ctx.createLinearGradient(meteor.x, meteor.y, meteor.x - meteor.vx * tail, meteor.y - meteor.vy * tail);
      const fade = Math.max(0, 1 - meteor.life / 70);
      g.addColorStop(0, `rgba(255,255,255,${0.9 * fade})`);
      g.addColorStop(1, 'rgba(255,255,255,0)');
      ctx.strokeStyle = g; ctx.lineWidth = 1.6;
      ctx.beginPath(); ctx.moveTo(meteor.x, meteor.y); ctx.lineTo(meteor.x - meteor.vx * tail, meteor.y - meteor.vy * tail); ctx.stroke();
      if (fade <= 0 || meteor.x < -200 || meteor.x > w + 200 || meteor.y > h + 200) { meteor = null; nextMeteor = t + 5000 + Math.random() * 7000; }
    };

    const loop = (t) => { if (!document.hidden) { draw(t); drawMeteor(t); } raf = requestAnimationFrame(loop); };
    const onMove = (e) => { mouse.x = e.clientX; mouse.y = e.clientY; if (still) draw(0); };
    const onLeave = () => { mouse.x = mouse.y = -9999; };
    const onScroll = () => { scroll = window.scrollY; };

    resize();
    if (!still) raf = requestAnimationFrame(loop);
    window.addEventListener('resize', resize);
    window.addEventListener('pointermove', onMove);
    document.addEventListener('mouseleave', onLeave);
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener('resize', resize);
      window.removeEventListener('pointermove', onMove);
      document.removeEventListener('mouseleave', onLeave);
      window.removeEventListener('scroll', onScroll);
    };
  }, []);
  return <canvas ref={ref} className="starfield" aria-hidden="true" />;
}
