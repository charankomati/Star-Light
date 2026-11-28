import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { Draggable } from 'gsap/Draggable';
import { useGSAP } from '@gsap/react';
import { ArrowRight, CalendarCheck, Hand } from 'lucide-react';
import { api } from './api';
import { listFrom, money, roomPrice, roomType, spacePhotos } from './lib';
import { Counter, Kinetic, Magnetic, Reveal, Tilt } from './effects';

gsap.registerPlugin(ScrollTrigger, Draggable, useGSAP);

const chapters = [
  { title: 'Search', photo: spacePhotos.search, text: 'See every available room in one list, with its price per night, room number and how many guests it fits.' },
  { title: 'Compare', photo: spacePhotos.compare, text: 'Filter by room type or search by room number to narrow the list down to what suits your trip.' },
  { title: 'Reserve', photo: spacePhotos.reserve, text: 'Choose check-in and check-out dates and the number of guests. The total is calculated before you confirm.' },
  { title: 'Manage', photo: spacePhotos.manage, text: 'All of your bookings live under My bookings. Open one to see the details or cancel it if plans change.' }
];

export default function Story({ session }) {
  const root = useRef(null);
  const [rooms, setRooms] = useState(null);
  useEffect(() => { api.rooms().then((r) => setRooms(listFrom(r))).catch(() => setRooms(null)); }, []);
  useEffect(() => { ScrollTrigger.refresh(); }, [rooms]);

  const prices = (rooms || []).map(roomPrice).filter((p) => p > 0);
  const stats = rooms?.length ? [
    { value: rooms.length, label: 'Rooms available' },
    { value: new Set(rooms.map(roomType)).size, label: 'Room types' },
    ...(prices.length ? [{ value: Math.min(...prices), label: 'From, per night', format: (n) => money(Math.round(n)) }] : [])
  ] : null;

  useGSAP(() => {
    const mm = gsap.matchMedia();
    mm.add({ motion: '(prefers-reduced-motion: no-preference)', wide: '(min-width: 768px)', fine: '(hover: hover) and (pointer: fine)' }, (ctx) => {
      const { motion, wide, fine } = ctx.conditions;
      if (!motion) return;
      const q = gsap.utils.selector(root);
      let removePointer;

      // Scene 1 — hero intro: mask reveal + zoom-in on the artwork, characters rise.
      gsap.timeline({ delay: 0.45 })
        .fromTo(q('.s-hero-media'), { clipPath: 'inset(48% 48% 48% 48% round 28px)' }, { clipPath: 'inset(0% 0% 0% 0% round 28px)', duration: 1.8, ease: 'expo.inOut' }, 0)
        .from(q('.s-hero-media img'), { scale: 1.6, duration: 2.4, ease: 'expo.out' }, 0.2)
        .from(q('.s-hero .char'), { yPercent: 120, rotate: 10, duration: 1.1, stagger: 0.022, ease: 'expo.out' }, 0.3)
        .from(q('.s-hero .fade-up'), { y: 34, autoAlpha: 0, duration: 1.1, stagger: 0.1, ease: 'expo.out' }, 0.9)
        .from(q('.glass-float'), { y: 80, autoAlpha: 0, scale: 0.85, duration: 1.3, stagger: 0.15, ease: 'expo.out' }, 1.1);

      // Hero on scroll: artwork zoom-pans while the copy floats away faster (parallax layers).
      const heroST = { trigger: q('.s-hero')[0], start: 'top top', end: 'bottom top', scrub: true };
      gsap.to(q('.s-hero-media img'), { scale: 1.3, xPercent: -8, ease: 'none', scrollTrigger: heroST });
      gsap.to(q('.s-hero-copy'), { yPercent: -35, autoAlpha: 0.1, ease: 'none', scrollTrigger: heroST });
      gsap.to(q('.g-wrap'), { y: (i) => -160 - i * 120, ease: 'none', scrollTrigger: heroST });

      // Pointer parallax on the hero layers.
      if (fine) {
        const media = { x: gsap.quickTo(q('.s-hero-media')[0], 'x', { duration: 1.2, ease: 'power3' }), y: gsap.quickTo(q('.s-hero-media')[0], 'y', { duration: 1.2, ease: 'power3' }) };
        const cards = q('.g-wrap').map((el, i) => ({ x: gsap.quickTo(el, 'x', { duration: 1 + i * 0.3, ease: 'power3' }), depth: 40 + i * 30 }));
        const hero = q('.s-hero')[0];
        const onMove = (e) => {
          const nx = e.clientX / window.innerWidth - 0.5, ny = e.clientY / window.innerHeight - 0.5;
          media.x(nx * -30); media.y(ny * -20);
          cards.forEach((c) => c.x(nx * c.depth));
        };
        hero.addEventListener('pointermove', onMove);
        removePointer = () => hero.removeEventListener('pointermove', onMove);

        // Floating glass cards can be thrown around and spring back home.
        Draggable.create(q('.glass-float'), {
          bounds: hero,
          onPress() { gsap.to(this.target, { scale: 1.06, duration: 0.3 }); },
          onRelease() { gsap.to(this.target, { x: 0, y: 0, scale: 1, duration: 1.4, ease: 'elastic.out(1, 0.4)' }); }
        });
      }

      // Kinetic headings elsewhere reveal per character as they enter the viewport.
      q('[data-kinetic]:not(.no-auto)').forEach((el) => {
        if (el.closest('.s-hero')) return;
        gsap.from(el.querySelectorAll('.char'), { yPercent: 115, rotate: 6, duration: 1, stagger: 0.018, ease: 'expo.out', scrollTrigger: { trigger: el, start: 'top 88%' } });
      });
      q('[data-fade]').forEach((el) => gsap.from(el, { y: 50, autoAlpha: 0, duration: 1.1, ease: 'expo.out', scrollTrigger: { trigger: el, start: 'top 90%' } }));

      // Scene 2 — chapters: vertical scroll pans a horizontal canvas of scenes.
      if (wide) {
        const track = q('.h-track')[0];
        const distance = () => track.scrollWidth - window.innerWidth;
        const pan = gsap.to(track, {
          x: () => -distance(), ease: 'none',
          scrollTrigger: { trigger: q('.s-chapters')[0], pin: true, scrub: 1, end: () => `+=${distance()}`, invalidateOnRefresh: true }
        });
        gsap.to(q('.h-progress i'), { scaleX: 1, ease: 'none', scrollTrigger: { trigger: q('.s-chapters')[0], start: 'top top', end: () => `+=${distance()}`, scrub: true, invalidateOnRefresh: true } });
        q('.h-panel.chapter').forEach((panel) => {
          const st = (extra) => ({ trigger: panel, containerAnimation: pan, scrub: true, ...extra });
          gsap.fromTo(panel.querySelector('.h-media'), { clipPath: 'polygon(0% 0%, 0% 0%, -30% 100%, -30% 100%)' }, { clipPath: 'polygon(0% 0%, 130% 0%, 100% 100%, -30% 100%)', ease: 'none', scrollTrigger: st({ start: 'left 95%', end: 'left 35%' }) });
          gsap.fromTo(panel.querySelector('.h-media img'), { xPercent: -14, scale: 1.25 }, { xPercent: 14, scale: 1.1, ease: 'none', scrollTrigger: st({ start: 'left right', end: 'right left' }) });
          gsap.fromTo(panel.querySelector('.h-copy'), { yPercent: 40, autoAlpha: 0 }, { yPercent: -10, autoAlpha: 1, ease: 'none', scrollTrigger: st({ start: 'left 75%', end: 'left 20%' }) });
          gsap.fromTo(panel.querySelector('.h-num'), { xPercent: 60 }, { xPercent: -60, ease: 'none', scrollTrigger: st({ start: 'left right', end: 'right left' }) });
        });
      }

      // Scene 3 — diagonal wipe from high-contrast artwork to a minimal light layout.
      gsap.timeline({ scrollTrigger: { trigger: q('.s-wipe')[0], start: 'top top', end: '+=160%', pin: true, scrub: 1 } })
        .to(q('.wipe-dark img'), { scale: 1.35, ease: 'none', duration: 1 }, 0)
        .to(q('.wipe-dark-title'), { xPercent: -30, autoAlpha: 0, ease: 'none', duration: 0.5 }, 0.1)
        .fromTo(q('.wipe-gold'), { clipPath: 'polygon(0% 0%, 215% 0%, 0% 215%)' }, { clipPath: 'polygon(0% 0%, 0% 0%, 0% 0%)', ease: 'power2.inOut', duration: 1 }, 0.12)
        .fromTo(q('.wipe-dark'), { clipPath: 'polygon(0% 0%, 200% 0%, 0% 200%)' }, { clipPath: 'polygon(0% 0%, 0% 0%, 0% 0%)', ease: 'power2.inOut', duration: 1 }, 0.05)
        .from(q('.wipe-light .char'), { yPercent: 120, stagger: 0.03, ease: 'expo.out', duration: 0.5 }, 0.75)
        .from(q('.wipe-light .wl-fade'), { y: 30, autoAlpha: 0, stagger: 0.08, duration: 0.4 }, 0.85)
        .fromTo(q('.wipe-thumb'), { clipPath: 'inset(100% 0% 0% 0% round 20px)' }, { clipPath: 'inset(0% 0% 0% 0% round 20px)', ease: 'expo.out', duration: 0.5 }, 0.9);

      // Scene 4 — zoom-pan: a framed photo grows to fill the screen beneath sticky copy.
      gsap.timeline({ scrollTrigger: { trigger: q('.s-zoom')[0], start: 'top top', end: '+=140%', pin: true, scrub: 1 } })
        .fromTo(q('.zoom-media'), { clipPath: 'inset(26% 31% 26% 31% round 28px)' }, { clipPath: 'inset(0% 0% 0% 0% round 0px)', ease: 'power2.inOut', duration: 1 }, 0)
        .fromTo(q('.zoom-media img'), { scale: 1.5, yPercent: 8 }, { scale: 1, yPercent: 0, ease: 'power2.inOut', duration: 1 }, 0)
        .fromTo(q('.zoom-copy'), { scale: 0.86 }, { scale: 1, ease: 'power2.inOut', duration: 1 }, 0)
        .from(q('.zoom-copy .fade-in'), { y: 30, autoAlpha: 0, stagger: 0.1, duration: 0.3 }, 0.65);

      document.fonts?.ready.then(() => ScrollTrigger.refresh());
      return () => removePointer?.();
    });
  }, { scope: root });

  return <div className="story" ref={root}>
    <section className="s-hero">
      <div className="s-hero-media"><img src={spacePhotos.hero} alt="Crescent moon against black space" /></div>
      <div className="s-hero-copy">
        <p className="pill fade-up"><span className="pulse" /> Taking reservations for {new Date().getFullYear()}</p>
        <Kinetic as="h1" className="s-title" parts={['Book your stay', ['in minutes.']]} />
        <p className="lead fade-up">Browse available rooms, choose your dates and see the full price before you confirm.</p>
        <div className="actions fade-up">
          <Magnetic><Link className="button primary large" to="/rooms">Browse rooms <ArrowRight size={18} /></Link></Magnetic>
          {!session && <Magnetic strength={0.25}><Link className="button glass-button large" to="/register">Create account</Link></Magnetic>}
        </div>
      </div>
      <div className="g-wrap g1"><div className="glass glass-float">
        <span className="tag">Featured</span>
        <h3>The Coastal Suite</h3>
        <p>from <b>{money(6500)}</b> / night</p>
        <span className="drag-hint"><Hand size={14} /> Drag me</span>
      </div></div>
      <div className="g-wrap g2"><div className="glass glass-float small">
        <span className="glass-icon"><CalendarCheck size={18} /></span>
        <span><b>Book online</b><br />any time</span>
      </div></div>
      <div className="s-hero-foot fade-up"><span>Scroll to explore</span><i /></div>
    </section>

    {/* Stable wrapper: GSAP re-parents the pinned sections, so React must not insert siblings next to them. */}
    <div className="stats-slot">{stats && <section className="stats">
      {stats.map((s, i) => <Reveal key={s.label} className="stat" delay={i * 120}>
        <b><Counter value={s.value} format={s.format} /></b>
        <span>{s.label}</span>
      </Reveal>)}
    </section>}</div>

    <section className="s-chapters">
      <div className="h-head">
        <p className="eyebrow">How booking works</p>
        <span className="h-progress" aria-hidden="true"><i /></span>
      </div>
      <div className="h-track">
        <div className="h-panel h-intro">
          <Kinetic parts={['From search', ['to check-in.']]} />
          <p data-fade>Four steps, start to finish. Keep scrolling to move through them.</p>
        </div>
        {chapters.map((c, i) => <article key={c.title} className="h-panel chapter">
          <span className="h-num" aria-hidden="true">0{i + 1}</span>
          <Tilt className="h-media" max={6}><img src={c.photo} alt="" loading="lazy" /></Tilt>
          <div className="h-copy glass">
            <span className="eyebrow">Step {i + 1}</span>
            <h3>{c.title}</h3>
            <p>{c.text}</p>
          </div>
        </article>)}
      </div>
    </section>

    <section className="s-wipe">
      <div className="wipe-light">
        <div className="wipe-light-inner">
          <p className="eyebrow wl-fade">Pricing</p>
          <Kinetic className="wipe-word no-auto" parts={['Clear.']} />
          <p className="wl-fade">The nightly rate and the total for your dates are shown before you book. The price you see is the price you confirm.</p>
          <Link className="wl-fade wipe-link" to="/rooms">Browse rooms <ArrowRight size={18} /></Link>
        </div>
        <img className="wipe-thumb" src={spacePhotos.calmRoom} alt="" loading="lazy" />
      </div>
      <div className="wipe-gold" aria-hidden="true" />
      <div className="wipe-dark">
        <img src={spacePhotos.nebula} alt="" />
        <Kinetic className="wipe-dark-title no-auto" parts={['Rooms for', ['every kind of trip.']]} />
      </div>
    </section>

    <section className="s-zoom">
      <div className="zoom-media"><img src={spacePhotos.starField} alt="" loading="lazy" /></div>
      <div className="zoom-copy">
        <p className="eyebrow">Available now</p>
        <h2>Find your <em>room.</em></h2>
        <div className="fade-in"><Magnetic><Link className="button primary large" to="/rooms">See available rooms <ArrowRight size={18} /></Link></Magnetic></div>
      </div>
    </section>



    <section className="cta-wrap">
      <div className="cta glass" data-fade>
        <div className="cta-glow" aria-hidden="true" />
        <p className="eyebrow">Get started</p>
        <Kinetic parts={['Ready to', ['book?']]} />
        <p>{session ? 'Pick a room and your dates. Your booking appears under My bookings straight away.' : 'Create a free account to reserve rooms and manage your bookings in one place.'}</p>
        <div className="actions">
          <Magnetic><Link className="button primary large" to="/rooms">Browse rooms <ArrowRight size={18} /></Link></Magnetic>
          {!session && <Magnetic strength={0.25}><Link className="button glass-button large" to="/register">Create account</Link></Magnetic>}
        </div>
      </div>
    </section>
  </div>;
}
