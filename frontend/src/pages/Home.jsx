import { useEffect, useMemo, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { Link } from 'react-router-dom';
import api, { errMsg } from '../api';
import { hue, MovieCard, Page, Poster, Toast } from '../components/ui.jsx';

const GENRES = ['All', 'Thriller', 'Drama', 'Comedy', 'Action', 'Sci-Fi', 'Romance', 'Animation', 'Family'];

const STEPS = [
  ['01', 'Pick your film', 'Browse now-showing releases by mood, language, or genre and check audience ratings.'],
  ['02', 'Claim the exact seat', 'Interactive theatre hall maps with atomic seat locking so nobody takes your spot.'],
  ['03', 'Walk right in', 'Instant payment confirmation and a digital ticket stub ready inside My tickets.'],
];

const PERKS = [
  ['✦', 'Live Seat Maps', 'Real-time availability'],
  ['⚡', 'Instant Booking', 'Atomic double-book guard'],
  ['↺', 'Easy Cancellation', 'Up to 2h before show'],
  ['★', 'Verified Reviews', 'Rate films you watch'],
];

function Curtain() {
  const [gone, setGone] = useState(!!sessionStorage.getItem('opened'));
  if (gone) return null;
  const t = { delay: 0.45, duration: 1.35, ease: [0.76, 0, 0.24, 1] };
  return (
    <div className="curtains" aria-hidden="true">
      <motion.div className="curtain l" initial={{ x: 0 }} animate={{ x: '-102%' }} transition={t}
        onAnimationComplete={() => { sessionStorage.setItem('opened', '1'); setGone(true); }} />
      <motion.div className="curtain r" initial={{ x: 0 }} animate={{ x: '102%' }} transition={t} />
      <motion.div className="curtain-seam" initial={{ opacity: 1, scaleY: 1 }} animate={{ opacity: 0, scaleY: 0.2 }}
        transition={{ duration: 0.55, delay: 0.35 }} />
    </div>
  );
}

function Spotlight({ movies }) {
  const featured = useMemo(() => movies.slice(0, 4), [movies]);
  const [idx, setIdx] = useState(0);

  useEffect(() => {
    if (featured.length < 2) return;
    const t = setInterval(() => setIdx((n) => (n + 1) % featured.length), 4200);
    return () => clearInterval(t);
  }, [featured.length]);

  if (!featured.length) {
    return (
      <div className="spotlight" aria-hidden="true">
        <div className="spotlight-stage"><div className="skeleton" /></div>
      </div>
    );
  }

  const current = featured[idx % featured.length];
  const h = hue(current.title);

  return (
    <motion.div
      className="spotlight"
      initial={{ opacity: 0, y: 28, rotate: 2 }}
      animate={{ opacity: 1, y: 0, rotate: 0 }}
      transition={{ duration: 0.8, delay: 0.25, ease: [0.22, 1, 0.36, 1] }}
    >
      <div className="spotlight-stage">
        <div className="spotlight-glow" style={{ '--spot-c': `hsl(${h} 85% 58% / 0.72)` }} />
        <motion.div className="spotlight-ghost" animate={{ rotate: -7, x: -16, y: 12 }} transition={{ duration: 0.7 }} />
        <motion.div className="spotlight-ghost" animate={{ rotate: 6, x: 16, y: 8 }} transition={{ duration: 0.7 }} />
        <AnimatePresence initial={false}>
          <motion.div
            key={current._id}
            style={{ position: 'absolute', inset: 0, zIndex: 2 }}
            initial={{ opacity: 0, x: 28, rotate: 3, scale: 0.95 }}
            animate={{ opacity: 1, x: 0, rotate: 0, scale: 1 }}
            exit={{ opacity: 0, x: -28, rotate: -3, scale: 0.95 }}
            transition={{ duration: 0.45, ease: [0.22, 1, 0.36, 1] }}
            whileHover={{ y: -6, scale: 1.02 }}
          >
            <Link to={`/movie/${current._id}`} className="spotlight-card">
              <Poster movie={current} showCta />
            </Link>
          </motion.div>
        </AnimatePresence>
      </div>

      <div className="spotlight-meta">
        <div style={{ minWidth: 0 }}>
          <div style={{ fontSize: '.72rem', textTransform: 'uppercase', letterSpacing: '.1em', color: 'var(--amber)' }}>
            Featured tonight
          </div>
          <div style={{ fontWeight: 700, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
            {current.title}
          </div>
        </div>
        <div className="spotlight-dots" role="tablist" aria-label="Featured films">
          {featured.map((f, i) => (
            <button
              key={f._id}
              type="button"
              role="tab"
              aria-selected={i === idx % featured.length}
              aria-label={`Show ${f.title}`}
              className={'s-dot' + (i === idx % featured.length ? ' on' : '')}
              onClick={() => setIdx(i)}
            />
          ))}
        </div>
      </div>
    </motion.div>
  );
}

export default function Home() {
  const [movies, setMovies] = useState(null);
  const [allMovies, setAllMovies] = useState([]);
  const [q, setQ] = useState('');
  const [genre, setGenre] = useState('All');
  const [err, setErr] = useState('');

  const hadOpened = useMemo(() => !!sessionStorage.getItem('opened'), []);
  const baseDelay = hadOpened ? 0.08 : 1.35;

  useEffect(() => {
    api.get('/movies').then((r) => setAllMovies(r.data)).catch(() => {});
  }, []);

  useEffect(() => {
    const id = setTimeout(() => {
      api.get('/movies', { params: { q: q || undefined, genre: genre === 'All' ? undefined : genre } })
        .then((r) => { setMovies(r.data); setErr(''); })
        .catch((e) => setErr(errMsg(e)));
    }, 200);
    return () => clearTimeout(id);
  }, [q, genre]);

  const marqueeItems = useMemo(() => {
    const base = allMovies.length
      ? allMovies.map((m) => `${m.title} · ${m.language || 'Feature'}`)
      : ['Now Showing', 'Reserve Exact Seats', 'Real-Time Availability', 'Digital Tickets'];
    return [...base, ...base, ...base, ...base];
  }, [allMovies]);

  const leadFilm = allMovies[0];

  return (
    <Page>
      <Curtain />

      <section className="hero-wrap">
        <div className="hero-beam" aria-hidden="true" />
        <div className="hero-grid">
          <div>
            <motion.div
              className="eyebrow"
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: baseDelay, duration: 0.45 }}
            >
              <span className="pulse-dot" aria-hidden="true" />
              Now showing · {allMovies.length || 6} films playing
            </motion.div>

            <h1 className="hero-title">
              {[
                ['Lights', false],
                ['down.', false],
              ].map(([w, acc], i) => (
                <span key={w} className="word-mask">
                  <motion.span
                    className={'word' + (acc ? ' accent' : '')}
                    initial={{ y: '108%' }}
                    animate={{ y: 0 }}
                    transition={{ delay: baseDelay + 0.08 + i * 0.1, duration: 0.6, ease: [0.22, 1, 0.36, 1] }}
                  >
                    {w}&nbsp;
                  </motion.span>
                </span>
              ))}
              <br />
              {['Seats', 'up.'].map((w, i) => (
                <span key={w} className="word-mask">
                  <motion.span
                    className="word accent"
                    initial={{ y: '108%' }}
                    animate={{ y: 0 }}
                    transition={{ delay: baseDelay + 0.28 + i * 0.1, duration: 0.62, ease: [0.22, 1, 0.36, 1] }}
                  >
                    {w}&nbsp;
                  </motion.span>
                </span>
              ))}
            </h1>

            <motion.p
              className="hero-lead"
              initial={{ opacity: 0, y: 14 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: baseDelay + 0.48, duration: 0.5 }}
            >
              Choose a film, pick the exact seat you want with real-time hall maps, and walk in with your ticket ready in your pocket.
            </motion.p>

            <motion.div
              className="hero-actions"
              initial={{ opacity: 0, y: 14 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: baseDelay + 0.58, duration: 0.5 }}
            >
              <a href="#now-showing" className="btn">Explore films ↓</a>
              {leadFilm && (
                <Link to={`/movie/${leadFilm._id}`} className="btn outline">
                  Book {leadFilm.title} →
                </Link>
              )}
            </motion.div>

            <motion.div
              className="search-wrap"
              initial={{ opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: baseDelay + 0.66, duration: 0.5 }}
            >
              <span className="search-icon" aria-hidden="true">
                <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round">
                  <circle cx="11" cy="11" r="7" />
                  <path d="m20 20-3.5-3.5" />
                </svg>
              </span>
              <input
                className="search"
                placeholder="Search a film by title or keyword..."
                value={q}
                onChange={(e) => setQ(e.target.value)}
                aria-label="Search movies"
              />
              {q && (
                <button type="button" className="search-clear" onClick={() => setQ('')} aria-label="Clear search">
                  ✕
                </button>
              )}
            </motion.div>
          </div>

          <Spotlight movies={allMovies} />
        </div>
      </section>

      <div className="marquee" aria-label="Now showing marquee">
        <div className="marquee-track">
          {marqueeItems.map((label, i) => (
            <span className="marquee-item" key={i}>
              <span>{label}</span>
              <span className="marquee-sep" aria-hidden="true">✦</span>
            </span>
          ))}
        </div>
      </div>

      <motion.div
        className="perks"
        initial={{ opacity: 0, y: 18 }}
        whileInView={{ opacity: 1, y: 0 }}
        viewport={{ once: true, amount: 0.3 }}
        transition={{ duration: 0.5 }}
      >
        {PERKS.map(([ico, title, sub]) => (
          <div className="perk" key={title}>
            <span className="perk-ico" aria-hidden="true">{ico}</span>
            <div>
              <b>{title}</b>
              <span>{sub}</span>
            </div>
          </div>
        ))}
      </motion.div>

      <section id="now-showing">
        <div className="section-head">
          <h2>Now showing</h2>
          {movies && (
            <span className="count-pill">
              Showing {movies.length} {movies.length === 1 ? 'film' : 'films'}
            </span>
          )}
        </div>

        <div className="chips">
          {GENRES.map((g) => (
            <button key={g} className={'chip' + (g === genre ? ' on' : '')} onClick={() => setGenre(g)}>
              {g === genre && (
                <motion.span
                  layoutId="genre-pill"
                  className="chip-bg"
                  transition={{ type: 'spring', stiffness: 380, damping: 30 }}
                />
              )}
              <span>{g}</span>
            </button>
          ))}
        </div>

        <Toast msg={err} />

        {movies === null ? (
          <div className="grid">
            {Array.from({ length: 6 }, (_, i) => <div className="skeleton" key={i} />)}
          </div>
        ) : !movies.length ? (
          <p className="empty">No films match that search. Clear the search or choose another genre.</p>
        ) : (
          <motion.div layout className="grid">
            <AnimatePresence mode="popLayout">
              {movies.map((m, i) => <MovieCard key={m._id} movie={m} i={i} />)}
            </AnimatePresence>
          </motion.div>
        )}
      </section>

      <section className="journey">
        <h2>From screen to seat in three steps</h2>
        <div className="journey-grid">
          {STEPS.map(([num, title, desc], i) => (
            <motion.article
              key={num}
              className="ticket-step"
              initial={{ opacity: 0, y: 26 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true, amount: 0.35 }}
              transition={{ delay: i * 0.1, duration: 0.5, ease: [0.22, 1, 0.36, 1] }}
            >
              <div className="step-num">{num}</div>
              <h3>{title}</h3>
              <p>{desc}</p>
            </motion.article>
          ))}
        </div>
      </section>

      <footer className="site-foot">
        <span><b style={{ color: 'var(--amber)' }}>IMovies</b> — Movie ticket booking made simple.</span>
        <span>Built with React · Framer Motion · Express · MongoDB</span>
      </footer>
    </Page>
  );
}
