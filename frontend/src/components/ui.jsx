import { forwardRef, useRef } from 'react';
import { motion, useMotionValue, useSpring, useTransform } from 'framer-motion';
import { Link, NavLink } from 'react-router-dom';
import { useAuth } from '../AuthContext.jsx';

export const Page = ({ children }) => (
  <motion.main
    className="page"
    initial={{ opacity: 0, y: 14 }}
    animate={{ opacity: 1, y: 0 }}
    exit={{ opacity: 0, y: -8 }}
    transition={{ duration: 0.35, ease: [0.22, 1, 0.36, 1] }}
  >
    {children}
  </motion.main>
);

export const hue = (s = '') => [...s].reduce((a, c) => (a * 31 + c.charCodeAt(0)) % 360, 7);

export function Poster({ movie, big, showCta = false }) {
  const h = hue(movie.title);
  return (
    <div className={'poster' + (big ? ' big' : '')} style={{ '--h': h }}>
      <div className="poster-art" aria-hidden="true">
        <div className="poster-ring" />
      </div>
      <div className="poster-glare" aria-hidden="true" />
      <div className="poster-top">
        <span className="poster-badge">{movie.genres?.[0] || 'Feature'}</span>
        {movie.avgRating ? <span className="poster-rate">★ {movie.avgRating}</span> : null}
      </div>
      <div className="poster-bottom">
        <span className="poster-title">{movie.title}</span>
        <div className="poster-foot">
          <span className="poster-lang">{movie.language} · {movie.duration} min</span>
          {showCta && <span className="poster-cta">Book →</span>}
        </div>
      </div>
    </div>
  );
}

export const MovieCard = forwardRef(function MovieCard({ movie, i }, forwardedRef) {
  const ref = useRef(null);
  const mx = useMotionValue(0);
  const my = useMotionValue(0);
  const rx = useSpring(useTransform(my, [-0.5, 0.5], [9, -9]), { stiffness: 260, damping: 24 });
  const ry = useSpring(useTransform(mx, [-0.5, 0.5], [-10, 10]), { stiffness: 260, damping: 24 });

  const onMove = (e) => {
    const el = ref.current;
    if (!el) return;
    const r = el.getBoundingClientRect();
    const px = (e.clientX - r.left) / r.width;
    const py = (e.clientY - r.top) / r.height;
    mx.set(px - 0.5);
    my.set(py - 0.5);
    el.style.setProperty('--mx', `${px * 100}%`);
    el.style.setProperty('--my', `${py * 100}%`);
  };

  const onLeave = () => {
    mx.set(0);
    my.set(0);
  };

  return (
    <motion.div
      ref={forwardedRef}
      layout
      className="card-shell"
      initial={{ opacity: 0, y: 28, scale: 0.96 }}
      animate={{ opacity: 1, y: 0, scale: 1 }}
      exit={{ opacity: 0, scale: 0.92 }}
      transition={{ delay: Math.min(i * 0.05, 0.35), type: 'spring', stiffness: 140, damping: 19 }}
    >
      <motion.div
        ref={ref}
        className="card"
        style={{ rotateX: rx, rotateY: ry }}
        onMouseMove={onMove}
        onMouseLeave={onLeave}
        whileHover={{ y: -8, scale: 1.02 }}
        whileTap={{ scale: 0.98 }}
      >
        <Link to={`/movie/${movie._id}`} style={{ textDecoration: 'none', display: 'block' }}>
          <Poster movie={movie} showCta />
        </Link>
      </motion.div>
    </motion.div>
  );
});

export function mapsQuery(theatre) {
  if (!theatre) return '';
  if (theatre.lat && theatre.lng) return `${theatre.lat},${theatre.lng}`;
  return [theatre.name, theatre.address, theatre.city].filter(Boolean).join(', ');
}
export const mapsEmbedUrl = (theatre) =>
  `https://maps.google.com/maps?q=${encodeURIComponent(mapsQuery(theatre))}&t=&z=15&ie=UTF8&iwloc=&output=embed`;
export const mapsOpenUrl = (theatre) =>
  `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(mapsQuery(theatre))}`;

const MOTES = Array.from({ length: 6 }, (_, i) => ({
  id: i,
  left: `${(i * 15 + 8) % 92}%`,
  size: `${3 + (i % 3)}px`,
  dur: `${16 + (i % 3) * 5}s`,
  delay: `${-(i * 3)}s`,
  dx: `${(i % 2 ? 1 : -1) * (16 + i * 5)}px`,
}));

export function CinemaAtmosphere() {
  return (
    <>
      <div className="aurora" aria-hidden="true" />
      <div className="motes" aria-hidden="true">
        {MOTES.map((m) => (
          <span
            key={m.id}
            className="mote"
            style={{
              left: m.left,
              width: m.size,
              height: m.size,
              animationDuration: m.dur,
              animationDelay: m.delay,
              '--dx': m.dx,
            }}
          />
        ))}
      </div>
      <div className="grain" aria-hidden="true" />
    </>
  );
}

export function Navbar() {
  const { user, logout } = useAuth();
  const link = ({ isActive }) => 'navlink' + (isActive ? ' on' : '');
  return (
    <header className="nav">
      <Link to="/" className="logo">
        <span className="logo-mark" aria-hidden="true">
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none">
            <path d="M4 7a2 2 0 0 1 2-2h12a2 2 0 0 1 2 2v3a2 2 0 0 0 0 4v3a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2v-3a2 2 0 0 0 0-4V7Z" fill="currentColor" />
            <circle cx="12" cy="12" r="2.2" fill="#240d14" />
          </svg>
        </span>
        IMovies
      </Link>
      <nav>
        <NavLink to="/" end className={link}>Now showing</NavLink>
        <NavLink to="/theatres" className={link}>Theatres</NavLink>
        {user && <NavLink to="/bookings" className={link}>My tickets</NavLink>}
        {user?.role === 'admin' && <NavLink to="/admin" className={link}>Admin</NavLink>}
        {user ? <button className="ghost" onClick={logout}>Log out ({user.name.split(' ')[0]})</button> : <NavLink to="/login" className={link}>Log in</NavLink>}
      </nav>
    </header>
  );
}

export const Toast = ({ msg }) => msg ? <motion.div className="toast" initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }}>{msg}</motion.div> : null;
