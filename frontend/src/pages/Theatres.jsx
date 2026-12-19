import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { motion } from 'framer-motion';
import api, { errMsg } from '../api';
import { mapsEmbedUrl, mapsOpenUrl, Page, Toast } from '../components/ui.jsx';

export default function Theatres() {
  const [theatres, setTheatres] = useState([]);
  const [shows, setShows] = useState([]);
  const [city, setCity] = useState('All');
  const [q, setQ] = useState('');
  const [selectedId, setSelectedId] = useState(null);
  const [err, setErr] = useState('');

  useEffect(() => {
    Promise.all([api.get('/theatres'), api.get('/shows')])
      .then(([t, s]) => {
        setTheatres(t.data);
        setShows(s.data);
        if (t.data.length) setSelectedId(t.data[0]._id);
      })
      .catch((e) => setErr(errMsg(e)));
  }, []);

  const cities = useMemo(() => ['All', ...new Set(theatres.map((t) => t.city).filter(Boolean))], [theatres]);

  const filtered = useMemo(() => {
    const query = q.trim().toLowerCase();
    return theatres.filter((t) =>
      (city === 'All' || t.city === city) &&
      (!query ||
        t.name.toLowerCase().includes(query) ||
        (t.area || '').toLowerCase().includes(query) ||
        (t.address || '').toLowerCase().includes(query) ||
        (t.city || '').toLowerCase().includes(query))
    );
  }, [theatres, city, q]);

  const active = filtered.find((t) => t._id === selectedId) || filtered[0] || null;

  const showCounts = useMemo(() => {
    const m = {};
    for (const s of shows) {
      const tid = s.theatre?._id;
      if (tid) m[tid] = (m[tid] || 0) + 1;
    }
    return m;
  }, [shows]);

  const activeMovies = useMemo(() => {
    if (!active) return [];
    const seen = new Set();
    const list = [];
    for (const s of shows) {
      if (s.theatre?._id === active._id && s.movie && !seen.has(s.movie)) {
        seen.add(s.movie);
        list.push(s);
      }
    }
    return list.slice(0, 6);
  }, [active, shows]);

  return (
    <Page>
      <div className="admin-head">
        <div>
          <h1 className="title">Delhi & Noida Theatres</h1>
          <p className="meta">Browse cinema locations, full street addresses, and preview any venue on Google Maps.</p>
        </div>
        <span className="count-pill">{filtered.length} theatres</span>
      </div>

      <div className="search-wrap" style={{ marginTop: 14 }}>
        <span className="search-icon" aria-hidden="true">
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round">
            <circle cx="11" cy="11" r="7" />
            <path d="m20 20-3.5-3.5" />
          </svg>
        </span>
        <input
          className="search"
          placeholder="Search theatre, mall, sector, or area..."
          value={q}
          onChange={(e) => setQ(e.target.value)}
        />
        {q && <button type="button" className="search-clear" onClick={() => setQ('')} aria-label="Clear search">✕</button>}
      </div>

      <div className="chips">
        {cities.map((c) => (
          <button key={c} className={'chip' + (city === c ? ' on' : '')} onClick={() => setCity(c)}>
            {c === city && <motion.span layoutId="theatre-city" className="chip-bg" />}
            <span>{c === 'All' ? 'All cities' : c}</span>
          </button>
        ))}
      </div>

      <Toast msg={err} />

      {!filtered.length ? (
        <p className="empty">No theatres match your search.</p>
      ) : (
        <div className="theatres-layout">
          <div className="theatres-list">
            {filtered.map((t) => {
              const isSelected = active?._id === t._id;
              return (
                <button
                  key={t._id}
                  type="button"
                  onClick={() => setSelectedId(t._id)}
                  className={'theatre-card' + (isSelected ? ' active' : '')}
                  style={{ textAlign: 'left', width: '100%' }}
                >
                  <div className="theatre-title">
                    <h3>{t.name}</h3>
                    {t.city && <span className={'pill ' + (t.city === 'Noida' ? 'warn' : 'ok')}>{t.city}</span>}
                  </div>
                  <p className="theatre-addr">📍 {t.address || `${t.area || ''} ${t.city || ''}`}</p>
                  <div className="meta" style={{ fontSize: '.82rem', marginBottom: 0 }}>
                    {t.rows * t.cols} seats ({t.rows}×{t.cols}) · {showCounts[t._id] || 0} upcoming shows
                  </div>
                </button>
              );
            })}
          </div>

          {active && (
            <div className="map-sticky">
              <div className="theatre-head" style={{ marginBottom: 10 }}>
                <div>
                  <div className="theatre-title">
                    <h3 style={{ fontSize: '1.35rem' }}>{active.name}</h3>
                    {active.city && <span className={'pill ' + (active.city === 'Noida' ? 'warn' : 'ok')}>{active.city}</span>}
                  </div>
                  <p className="theatre-addr">📍 {active.address || `${active.name}, ${active.city}`}</p>
                </div>
                <a className="btn sm" href={mapsOpenUrl(active)} target="_blank" rel="noreferrer">
                  Directions ↗
                </a>
              </div>

              <div className="map-frame-wrap">
                <iframe
                  key={active._id}
                  className="map-frame"
                  title={`Google Map for ${active.name}`}
                  src={mapsEmbedUrl(active)}
                  loading="lazy"
                  referrerPolicy="no-referrer-when-downgrade"
                />
              </div>

              {activeMovies.length > 0 && (
                <div style={{ marginTop: 14 }}>
                  <div className="meta" style={{ fontSize: '.8rem', textTransform: 'uppercase', letterSpacing: '.06em', marginBottom: 8 }}>
                    Next shows here
                  </div>
                  <div className="row-actions">
                    {activeMovies.map((s) => (
                      <Link key={s._id} to={`/book/${s._id}`} className="btn sm outline">
                        {new Date(s.startTime).toLocaleTimeString('en-IN', { hour: 'numeric', minute: '2-digit' })} · ₹{s.price}
                      </Link>
                    ))}
                  </div>
                </div>
              )}
            </div>
          )}
        </div>
      )}
    </Page>
  );
}
