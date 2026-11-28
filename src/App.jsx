import { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import { Link, NavLink, Navigate, Route, Routes, useLocation, useNavigate, useParams } from 'react-router-dom';
import {
  ArrowLeft, ArrowRight, BedDouble, CalendarDays, CircleAlert, CircleCheck, Eye, EyeOff,
  LogOut, Menu, Minus, Moon, Plus, RotateCw, Search, Sparkles, Users, Wallet, X
} from 'lucide-react';
import { SESSION_EXPIRED, SESSION_EXPIRED_MESSAGE, api, isTokenExpired } from './api';
import { listFrom, money, plural, roomCapacity, roomPhoto, roomPrice, roomType, spacePhotos } from './lib';
import { Cursor, Magnetic, Reveal, ScrollProgress, SmoothScroll, SplitText, Starfield, Tilt, getLenis } from './effects';
import Story from './Story';

const dateFmt = (v) => v ? new Intl.DateTimeFormat('en-IN', { day: 'numeric', month: 'short', year: 'numeric' }).format(new Date(`${v}T00:00:00`)) : '—';
const dayFmt = (v) => v ? new Intl.DateTimeFormat('en-IN', { weekday: 'short' }).format(new Date(`${v}T00:00:00`)) : '';
const localISO = (d) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
const today = () => localISO(new Date());
const addDays = (iso, n) => { const d = new Date(`${iso}T00:00:00`); d.setDate(d.getDate() + n); return localISO(d); };
const nightsBetween = (from, to) => from && to && to > from ? Math.round((new Date(`${to}T00:00:00`) - new Date(`${from}T00:00:00`)) / 86400000) : 0;
const tokenFrom = (data) => data?.token || data?.jwt || data?.accessToken || data?.data?.token || (typeof data === 'string' ? data : null);
const userFrom = (data) => data?.user || data?.data?.user || null;
const initials = (user) => (user?.name || user?.email || '?').split(/[\s@.]+/).filter(Boolean).slice(0, 2).map((s) => s[0].toUpperCase()).join('');

const bookingTitle = (b) => b.roomType || b.room?.roomType || `Room ${b.roomNumber || b.room?.roomNumber || b.roomId}`;

function App() {
  const [session, setSession] = useState(() => {
    const stored = JSON.parse(localStorage.getItem('starlight-session') || 'null');
    if (stored?.token && isTokenExpired(stored.token)) { localStorage.removeItem('starlight-session'); return null; }
    return stored;
  });
  const saveSession = (next) => {
    setSession(next);
    next ? localStorage.setItem('starlight-session', JSON.stringify(next)) : localStorage.removeItem('starlight-session');
  };
  const { pathname } = useLocation();
  const navigate = useNavigate();
  // The API reports an expired or rejected token: sign out and ask for a fresh login, then come back here.
  useEffect(() => {
    const onExpired = () => {
      saveSession(null);
      navigate('/login', { replace: true, state: { expired: true, from: window.location.pathname } });
    };
    window.addEventListener(SESSION_EXPIRED, onExpired);
    return () => window.removeEventListener(SESSION_EXPIRED, onExpired);
  }, []);
  useEffect(() => { getLenis()?.scrollTo(0, { immediate: true, force: true }); window.scrollTo(0, 0); }, [pathname]);
  return <>
    <SmoothScroll />
    <Starfield />
    <ScrollProgress />
    <Cursor />
    <div key={`curtain-${pathname}`} className="curtain" aria-hidden="true"><span /><span /></div>
    <Navbar session={session} logout={() => saveSession(null)} />
    <main key={pathname} className="route">
      <Routes>
        <Route path="/" element={<Story session={session} />} />
        <Route path="/rooms" element={<Rooms session={session} />} />
        <Route path="/login" element={session ? <Navigate to="/rooms" replace /> : <Auth mode="login" saveSession={saveSession} />} />
        <Route path="/register" element={session ? <Navigate to="/rooms" replace /> : <Auth mode="register" saveSession={saveSession} />} />
        <Route path="/bookings" element={<Protected session={session}><Bookings session={session} /></Protected>} />
        <Route path="/bookings/:id" element={<Protected session={session}><BookingDetail session={session} /></Protected>} />
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </main>
    <footer>
      <p className="footer-word" aria-hidden="true">Starlight</p>
      <div className="footer-row">
        <Link className="brand small" to="/"><span className="brand-mark">S</span>Starlight Stays</Link>
        <p>© {new Date().getFullYear()} Starlight Stays & Resorts. All rights reserved.</p>
      </div>
    </footer>
  </>;
}

function Navbar({ session, logout }) {
  const [open, setOpen] = useState(false);
  const navigate = useNavigate();
  const { pathname } = useLocation();
  useEffect(() => setOpen(false), [pathname]);
  const signOut = () => { logout(); navigate('/'); };
  return <header>
    <Link className="brand" to="/" aria-label="Starlight Stays home"><span className="brand-mark">S</span><span>STARLIGHT <i>STAYS</i></span></Link>
    <button className="menu" onClick={() => setOpen(!open)} aria-label={open ? 'Close menu' : 'Open menu'} aria-expanded={open}>{open ? <X size={20} /> : <Menu size={20} />}</button>
    <nav className={open ? 'open' : ''}>
      <div className="nav-links">
        <NavLink to="/" end>Home</NavLink>
        <NavLink to="/rooms">Rooms</NavLink>
        {session && <NavLink to="/bookings">My bookings</NavLink>}
      </div>
      {session ? <div className="nav-account">
        <span className="user-chip" title={session.user?.email}><span className="avatar">{initials(session.user)}</span>{session.user?.name || session.user?.email || 'Account'}</span>
        <button className="icon-button" onClick={signOut} aria-label="Sign out" title="Sign out"><LogOut size={17} /><span>Sign out</span></button>
      </div> : <div className="nav-account">
        <NavLink className="nav-signin" to="/login">Sign in</NavLink>
        <Link className="button primary small" to="/register">Create account</Link>
      </div>}
    </nav>
  </header>;
}

function Protected({ session, children }) {
  const { pathname } = useLocation();
  return session ? children : <Navigate to="/login" replace state={{ from: pathname }} />;
}

function Auth({ mode, saveSession }) {
  const nav = useNavigate();
  const location = useLocation();
  const isLogin = mode === 'login';
  const [form, setForm] = useState({ name: '', email: '', password: '', confirmPassword: '' });
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const [showPassword, setShowPassword] = useState(false);
  const set = (key) => (v) => setForm({ ...form, [key]: v });
  useEffect(() => setError(''), [mode]);

  const submit = async (e) => {
    e.preventDefault();
    setError('');
    if (!isLogin && form.password !== form.confirmPassword) return setError('Passwords do not match.');
    if (form.password.length < 6) return setError('Password must have at least 6 characters.');
    setLoading(true);
    try {
      const payload = isLogin ? { email: form.email, password: form.password } : { name: form.name, email: form.email, password: form.password };
      const data = isLogin ? await api.login(payload) : await api.register(payload);
      const token = tokenFrom(data);
      if (isLogin && !token) throw new Error('Login succeeded but no JWT was found in the response. Check the response property name in src/api.js.');
      if (token) {
        saveSession({ token, user: userFrom(data) || { name: form.name, email: form.email } });
        nav(location.state?.from || '/rooms', { replace: true });
      } else {
        nav('/login', { state: { registered: true, email: form.email } });
      }
    } catch (err) {
      setError(err.message || 'Unable to continue. Please try again.');
    } finally {
      setLoading(false);
    }
  };

  const passwordToggle = <button type="button" className="field-action" onClick={() => setShowPassword(!showPassword)} aria-label={showPassword ? 'Hide password' : 'Show password'}>{showPassword ? <EyeOff size={18} /> : <Eye size={18} />}</button>;

  return <section className="auth-shell">
    <div className="auth-aside" style={{ '--auth-bg': `url('${isLogin ? spacePhotos.login : spacePhotos.register}')` }}>
      <div className="aurora" aria-hidden="true"><i /><i /><i /></div>
      <p className="eyebrow intro" style={{ '--delay': '100ms' }}>Starlight Stays</p>
      <SplitText parts={isLogin ? ['Welcome', ['back.']] : ['Create your', ['account.']]} delay={200} />
      <ul className="auth-points">
        {['Reserve any available room online', 'See all of your bookings in one place', 'Cancel a booking if your plans change'].map((t, i) =>
          <li key={t} className="intro" style={{ '--delay': `${700 + i * 120}ms` }}><CircleCheck size={18} /> {t}</li>)}
      </ul>
    </div>
    <div className="auth-main">
      <form className="auth-card intro" style={{ '--delay': '300ms' }} onSubmit={submit}>
        <h2>{isLogin ? 'Sign in' : 'Create your account'}</h2>
        <p className="muted">{isLogin ? 'Use the email and password you registered with.' : 'All fields are required.'}</p>
        {isLogin && location.state?.expired && <Alert tone="info" text={SESSION_EXPIRED_MESSAGE} />}
        {isLogin && location.state?.registered && <Alert tone="success" text="Account created. Sign in to start booking." />}
        {error && <Alert text={error} />}
        {!isLogin && <Field label="Full name" value={form.name} onChange={set('name')} autoComplete="name" placeholder="Jane Doe" required />}
        <Field label="Email address" type="email" value={form.email} onChange={set('email')} autoComplete="email" placeholder="you@example.com" required />
        <Field label="Password" type={showPassword ? 'text' : 'password'} value={form.password} onChange={set('password')} autoComplete={isLogin ? 'current-password' : 'new-password'} hint={isLogin ? null : 'At least 6 characters'} action={passwordToggle} required />
        {!isLogin && <Field label="Confirm password" type={showPassword ? 'text' : 'password'} value={form.confirmPassword} onChange={set('confirmPassword')} autoComplete="new-password" required />}
        <button className="button primary full" disabled={loading}>{loading ? <><span className="spinner" /> Please wait…</> : <>{isLogin ? 'Sign in' : 'Create account'} <ArrowRight size={18} /></>}</button>
        <p className="switch">{isLogin ? 'New to Starlight?' : 'Already have an account?'} <Link to={isLogin ? '/register' : '/login'}>{isLogin ? 'Create an account' : 'Sign in'}</Link></p>
      </form>
    </div>
  </section>;
}

function Field({ label, type = 'text', value, onChange, hint, action, ...rest }) {
  return <label className="field">
    <span className="field-label">{label}</span>
    <span className="field-control">
      <input type={type} value={value} onChange={(e) => onChange(e.target.value)} {...rest} />
      {action}
    </span>
    {hint && <span className="field-hint">{hint}</span>}
  </label>;
}

function Alert({ text, action, tone = 'error' }) {
  return <div className={`alert ${tone}`} role={tone === 'error' ? 'alert' : 'status'}>
    {tone === 'success' ? <CircleCheck size={18} /> : <CircleAlert size={18} />}
    <span>{text}</span>
    {action}
  </div>;
}

function Rooms({ session }) {
  const [rooms, setRooms] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [query, setQuery] = useState('');
  const [type, setType] = useState('');
  const [selected, setSelected] = useState(null);
  const load = () => {
    setLoading(true);
    setError('');
    api.rooms().then((r) => setRooms(listFrom(r))).catch((e) => setError(e.message)).finally(() => setLoading(false));
  };
  useEffect(load, []);
  const types = [...new Set(rooms.map((r) => r.roomType || r.type).filter(Boolean))];
  const filtered = rooms.filter((r) => `${r.roomNumber || ''} ${r.roomType || r.type || ''}`.toLowerCase().includes(query.trim().toLowerCase()) && (!type || (r.roomType || r.type) === type));
  const filtering = query || type;
  const reset = () => { setQuery(''); setType(''); };

  return <section className="page">
    <div className="page-heading">
      <div>
        <p className="eyebrow intro">Rooms</p>
        <SplitText parts={['Available', ['rooms']]} delay={150} />
      </div>
      <p className="intro" style={{ '--delay': '500ms' }}>Prices are per night. Select Reserve on any room to choose your dates and confirm.</p>
    </div>
    <div className="toolbar intro" style={{ '--delay': '600ms' }}>
      <label className="search">
        <Search size={18} />
        <input placeholder="Search by room number or type" value={query} onChange={(e) => setQuery(e.target.value)} aria-label="Search rooms" />
        {query && <button className="clear" onClick={() => setQuery('')} aria-label="Clear search"><X size={16} /></button>}
      </label>
      <div className="chips" role="group" aria-label="Filter by room type">
        <button className={!type ? 'chip active' : 'chip'} onClick={() => setType('')}>All</button>
        {types.map((t) => <button key={t} className={type === t ? 'chip active' : 'chip'} onClick={() => setType(t)}>{t}</button>)}
      </div>
    </div>
    {!loading && !error && <p className="result-count">{filtering ? `${plural(filtered.length, 'room')} match your filters` : `${plural(rooms.length, 'room')} available`}{filtering && <button className="link" onClick={reset}>Clear filters</button>}</p>}
    {error && <Alert text={`Couldn't load rooms. ${error}`} action={<button className="button ghost small" onClick={load}><RotateCw size={15} /> Try again</button>} />}
    {loading ? <div className="room-grid">{[0, 1, 2].map((i) => <div key={i} className="room-card skeleton"><div className="room-image" /><div className="room-body"><i /><i /><i /></div></div>)}</div>
      : filtered.length ? <div className="room-grid">{filtered.map((room, i) => <Reveal key={room.id || room.roomId} delay={(i % 3) * 120}><RoomCard room={room} onBook={() => setSelected(room)} /></Reveal>)}</div>
      : !error && <Empty title="No rooms found" text={filtering ? 'Nothing matches your search. Try a different term or room type.' : 'There are no rooms available right now. Please check back soon.'} action={filtering && <button className="button ghost" onClick={reset}>Clear filters</button>} />}
    {selected && <BookingModal room={selected} session={session} close={() => setSelected(null)} />}
  </section>;
}

function RoomCard({ room, onBook }) {
  const type = roomType(room);
  return <Tilt as="article" className="room-card" max={9}>
    <div className="room-image">
      <img src={roomPhoto(type)} alt={`${type} room`} loading="lazy" />
      <span className="tag">{type}</span>
    </div>
    <div className="room-body">
      <div className="room-title">
        <h3>{type}</h3>
        <span className="room-no">Room {room.roomNumber || room.id}</span>
      </div>
      <ul className="room-meta">
        <li><Users size={16} /> Up to {plural(roomCapacity(room), 'guest')}</li>
        <li><CircleCheck size={16} /> Available now</li>
      </ul>
      <div className="room-footer">
        <p className="price"><b>{money(roomPrice(room))}</b><span>/ night</span></p>
        <Magnetic strength={0.3}><button className="button primary small" onClick={onBook}>Reserve <ArrowRight size={16} /></button></Magnetic>
      </div>
    </div>
  </Tilt>;
}

function BookingModal({ room, session, close }) {
  const nav = useNavigate();
  const capacity = roomCapacity(room);
  const [form, setForm] = useState({ checkInDate: today(), checkOutDate: addDays(today(), 1), guests: 1 });
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const price = roomPrice(room);
  const nights = nightsBetween(form.checkInDate, form.checkOutDate);
  const total = price * nights;

  useEffect(() => {
    const onKey = (e) => e.key === 'Escape' && close();
    document.addEventListener('keydown', onKey);
    document.body.style.overflow = 'hidden';
    getLenis()?.stop();
    return () => { document.removeEventListener('keydown', onKey); document.body.style.overflow = ''; getLenis()?.start(); };
  }, [close]);

  const setCheckIn = (v) => setForm((f) => ({ ...f, checkInDate: v, checkOutDate: f.checkOutDate > v ? f.checkOutDate : addDays(v, 1) }));
  const setGuests = (n) => setForm((f) => ({ ...f, guests: Math.min(capacity, Math.max(1, n)) }));

  const submit = async (e) => {
    e.preventDefault();
    if (!session) return nav('/login', { state: { from: '/rooms' } });
    if (!nights) return setError('Check-out must be at least one day after check-in.');
    setLoading(true);
    setError('');
    try {
      await api.createBooking({ roomId: room.id || room.roomId, checkInDate: form.checkInDate, checkOutDate: form.checkOutDate, guests: Number(form.guests), totalPrice: total }, session.token);
      close();
      nav('/bookings');
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  return createPortal(<div className="modal-backdrop" data-lenis-prevent onMouseDown={close}>
    <div className="modal" role="dialog" aria-modal="true" aria-labelledby="modal-title" onMouseDown={(e) => e.stopPropagation()}>
      <div className="modal-media">
        <img src={roomPhoto(roomType(room))} alt="" />
        <button className="close" onClick={close} aria-label="Close"><X size={20} /></button>
      </div>
      <div className="modal-body">
        <p className="eyebrow">Reserve</p>
        <h2 id="modal-title">{roomType(room)}</h2>
        <p className="muted">Room {room.roomNumber || room.id} · {money(price)} per night · up to {plural(capacity, 'guest')}</p>
        {error && <Alert text={error} />}
        <form onSubmit={submit} className="booking-form">
          <Field label="Check-in" type="date" value={form.checkInDate} onChange={setCheckIn} min={today()} required />
          <Field label="Check-out" type="date" value={form.checkOutDate} onChange={(v) => setForm({ ...form, checkOutDate: v })} min={addDays(form.checkInDate, 1)} required />
          <div className="field span-2">
            <span className="field-label">Guests</span>
            <div className="stepper">
              <button type="button" onClick={() => setGuests(form.guests - 1)} disabled={form.guests <= 1} aria-label="Fewer guests"><Minus size={16} /></button>
              <output aria-live="polite">{plural(form.guests, 'guest')}</output>
              <button type="button" onClick={() => setGuests(form.guests + 1)} disabled={form.guests >= capacity} aria-label="More guests"><Plus size={16} /></button>
            </div>
            <span className="field-hint">Maximum {capacity} for this room</span>
          </div>
          <dl className="summary span-2">
            <div><dt>{money(price)} × {plural(nights, 'night')}</dt><dd>{money(total)}</dd></div>
            <div className="summary-total"><dt>Total</dt><dd>{money(total)}</dd></div>
          </dl>
          <button className="button primary full span-2" disabled={loading || (session && !nights)}>
            {!session ? <>Sign in to reserve <ArrowRight size={18} /></> : loading ? <><span className="spinner" /> Confirming…</> : <>Confirm reservation · {money(total)}</>}
          </button>
          <p className="fine-print span-2">You can review or cancel this reservation anytime from My bookings.</p>
        </form>
      </div>
    </div>
  </div>, document.body);
}

function Bookings({ session }) {
  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  useEffect(() => {
    api.bookings(session.token).then((r) => setItems(listFrom(r))).catch((e) => setError(e.message)).finally(() => setLoading(false));
  }, [session.token]);
  return <section className="page narrow">
    <div className="page-heading compact">
      <div>
        <p className="eyebrow intro">Account</p>
        <SplitText parts={['My', ['bookings']]} delay={150} />
      </div>
      <Link className="button ghost" to="/rooms"><Plus size={17} /> New booking</Link>
    </div>
    {error && <Alert text={`Couldn't load your bookings. ${error}`} />}
    {loading ? <Loader text="Loading your bookings…" />
      : items.length ? <div className="booking-list">{items.map((b, i) => <Reveal key={b.id || b.bookingId} delay={i * 100}><BookingCard booking={b} /></Reveal>)}</div>
      : !error && <Empty title="No stays planned yet" text="When you reserve a room, it will appear here." action={<Link className="button primary" to="/rooms">Explore rooms <ArrowRight size={18} /></Link>} />}
  </section>;
}

function Status({ status }) {
  const s = String(status || 'CONFIRMED').toLowerCase();
  return <span className={`status ${s}`}>{s === 'cancelled' ? <X size={13} /> : <CircleCheck size={13} />}{s.charAt(0).toUpperCase() + s.slice(1)}</span>;
}

function BookingCard({ booking }) {
  const id = booking.id || booking.bookingId;
  const nights = nightsBetween(booking.checkInDate, booking.checkOutDate);
  return <Tilt as={Link} className="booking-card" to={`/bookings/${id}`} max={4}>
    <div className="booking-date">
      <span>{booking.checkInDate ? new Date(`${booking.checkInDate}T00:00:00`).toLocaleString('en-IN', { month: 'short' }) : '—'}</span>
      <b>{booking.checkInDate ? new Date(`${booking.checkInDate}T00:00:00`).getDate() : ''}</b>
    </div>
    <div className="booking-main">
      <div className="booking-title"><h3>{bookingTitle(booking)}</h3><Status status={booking.status} /></div>
      <p>{dateFmt(booking.checkInDate)} → {dateFmt(booking.checkOutDate)}</p>
      <p className="booking-meta"><span><Moon size={14} /> {plural(nights, 'night')}</span><span><Users size={14} /> {plural(booking.guests || 1, 'guest')}</span><span>#{id}</span></p>
    </div>
    <div className="booking-side">
      <b>{money(booking.totalPrice)}</b>
      <span className="link">View details <ArrowRight size={15} /></span>
    </div>
  </Tilt>;
}

function BookingDetail({ session }) {
  const { id } = useParams();
  const [booking, setBooking] = useState(null);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(true);
  const [confirming, setConfirming] = useState(false);
  const [cancelling, setCancelling] = useState(false);
  const load = () => {
    setLoading(true);
    setError('');
    api.booking(id, session.token).then(setBooking).catch((e) => setError(e.message)).finally(() => setLoading(false));
  };
  useEffect(load, [id]);
  const cancel = async () => {
    setCancelling(true);
    try {
      await api.cancelBooking(id, session.token);
      setConfirming(false);
      load();
    } catch (e) {
      setError(e.message);
    } finally {
      setCancelling(false);
    }
  };

  if (loading) return <section className="page narrow"><Loader text="Loading booking…" /></section>;
  if (!booking) return <section className="page narrow"><Alert text={error || 'Booking not found.'} /><Link className="button ghost" to="/bookings"><ArrowLeft size={17} /> Back to bookings</Link></section>;

  const status = String(booking.status || 'CONFIRMED').toUpperCase();
  const nights = nightsBetween(booking.checkInDate, booking.checkOutDate);
  const title = bookingTitle(booking);
  return <section className="page narrow">
    <Link className="back" to="/bookings"><ArrowLeft size={16} /> All bookings</Link>
    <article className="detail-card intro" style={{ '--delay': '100ms' }}>
      <div className="detail-media"><img src={roomPhoto(booking.roomType || booking.room?.roomType)} alt="" /></div>
      <div className="detail-content">
        <div className="detail-title">
          <div>
            <p className="eyebrow">Booking #{id}</p>
            <h1>{title}</h1>
          </div>
          <Status status={status} />
        </div>
        {error && <Alert text={error} />}
        <div className="detail-grid">
          {[
            { icon: <CalendarDays size={18} />, label: 'Check-in', value: dateFmt(booking.checkInDate), sub: dayFmt(booking.checkInDate) },
            { icon: <CalendarDays size={18} />, label: 'Check-out', value: dateFmt(booking.checkOutDate), sub: dayFmt(booking.checkOutDate) },
            { icon: <Users size={18} />, label: 'Guests', value: plural(booking.guests || 1, 'guest') },
            { icon: <BedDouble size={18} />, label: 'Length of stay', value: plural(nights, 'night') }
          ].map((info, i) => <Reveal key={info.label} delay={250 + i * 90}><Info {...info} /></Reveal>)}
        </div>
        <dl className="summary">
          {nights > 0 && <div><dt>{money(Number(booking.totalPrice || 0) / nights)} × {plural(nights, 'night')}</dt><dd>{money(booking.totalPrice)}</dd></div>}
          <div className="summary-total"><dt><Wallet size={17} /> Total</dt><dd>{money(booking.totalPrice)}</dd></div>
        </dl>
        {status !== 'CANCELLED' && (confirming
          ? <div className="confirm-box" role="alert">
              <p><b>Cancel this reservation?</b> This can't be undone.</p>
              <div className="actions">
                <button className="button danger" disabled={cancelling} onClick={cancel}>{cancelling ? <><span className="spinner" /> Cancelling…</> : 'Yes, cancel booking'}</button>
                <button className="button ghost" disabled={cancelling} onClick={() => setConfirming(false)}>Keep booking</button>
              </div>
            </div>
          : <button className="button danger-outline" onClick={() => setConfirming(true)}>Cancel reservation</button>)}
      </div>
    </article>
  </section>;
}

function Info({ icon, label, value, sub }) {
  return <div className="info"><span className="info-icon">{icon}</span><div><span>{label}</span><b>{value}</b>{sub && <small>{sub}</small>}</div></div>;
}
function Loader({ text = 'Loading…' }) { return <div className="loader" role="status"><span className="spinner large" /><span>{text}</span></div>; }
function Empty({ title, text, action }) {
  return <div className="empty"><span className="empty-icon"><Sparkles size={24} /></span><h2>{title}</h2><p>{text}</p>{action}</div>;
}

export default App;
