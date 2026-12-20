import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { motion } from 'framer-motion';
import api, { errMsg, when } from '../api';
import { useAuth } from '../AuthContext.jsx';
import { mapsOpenUrl, Page, Toast } from '../components/ui.jsx';
import TicketQR from '../components/TicketQR.jsx';

const TABS = [
  ['overview', 'Overview'],
  ['verify', 'Verify ticket'],
  ['movies', 'Movies'],
  ['theatres', 'Theatres'],
  ['shows', 'Shows'],
  ['bookings', 'Bookings'],
  ['users', 'Users & reviews'],
];

const emptyMovie = { title: '', language: 'English', duration: 120, releaseDate: '', genres: '', cast: '', description: '' };
const emptyTheatre = { name: '', city: 'Delhi', area: '', address: '', lat: '', lng: '', rows: 8, cols: 12 };
const emptyShow = { movie: '', theatre: '', startTime: '', price: 280 };

const toLocalInput = (d) => {
  if (!d) return '';
  const dt = new Date(d);
  const pad = (n) => String(n).padStart(2, '0');
  return `${dt.getFullYear()}-${pad(dt.getMonth() + 1)}-${pad(dt.getDate())}T${pad(dt.getHours())}:${pad(dt.getMinutes())}`;
};

const toDateInput = (d) => (d ? new Date(d).toISOString().slice(0, 10) : '');

const csvEscape = (v) => `"${String(v ?? '').replaceAll('"', '""')}"`;
function downloadCsv(filename, headers, rows) {
  const lines = [headers.map(csvEscape).join(','), ...rows.map((r) => r.map(csvEscape).join(','))];
  const blob = new Blob([lines.join('\n')], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
}

export default function Admin() {
  const { user: me } = useAuth();
  const [tab, setTab] = useState('overview');
  const [loading, setLoading] = useState(true);
  const [msg, setMsg] = useState('');
  const [msgOk, setMsgOk] = useState(false);

  const [stats, setStats] = useState(null);
  const [movies, setMovies] = useState([]);
  const [theatres, setTheatres] = useState([]);
  const [shows, setShows] = useState([]);
  const [bookings, setBookings] = useState([]);
  const [users, setUsers] = useState([]);
  const [reviews, setReviews] = useState([]);

  const [movieForm, setMovieForm] = useState(emptyMovie);
  const [editingMovieId, setEditingMovieId] = useState(null);
  const [movieQuery, setMovieQuery] = useState('');

  const [theatreForm, setTheatreForm] = useState(emptyTheatre);
  const [editingTheatreId, setEditingTheatreId] = useState(null);

  const [showForm, setShowForm] = useState(emptyShow);
  const [editingShowId, setEditingShowId] = useState(null);
  const [showMovieFilter, setShowMovieFilter] = useState('');

  const [bookingFilter, setBookingFilter] = useState('all');

  const [verifyInput, setVerifyInput] = useState('');
  const [verifyResult, setVerifyResult] = useState(null);
  const [verifyBusy, setVerifyBusy] = useState(false);
  const [camActive, setCamActive] = useState(false);
  const videoRef = useRef(null);
  const streamRef = useRef(null);
  const scanTimerRef = useRef(null);

  const stopCamera = useCallback(() => {
    if (scanTimerRef.current) {
      window.clearInterval(scanTimerRef.current);
      scanTimerRef.current = null;
    }
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((tr) => tr.stop());
      streamRef.current = null;
    }
    setCamActive(false);
  }, []);

  useEffect(() => {
    if (tab !== 'verify') stopCamera();
    return () => stopCamera();
  }, [tab, stopCamera]);

  const runVerify = useCallback(async (rawCode, checkIn = false) => {
    const code = String(rawCode ?? verifyInput).trim();
    if (!code) {
      notify('Enter a ticket code or scan a QR payload.', false);
      return;
    }
    setVerifyBusy(true);
    try {
      const r = await api.post('/admin/verify', { code, checkIn });
      setVerifyResult(r.data);
      if (checkIn && r.data.state === 'checked_in') {
        notify('Ticket verified and checked in!', true);
        await loadAll();
      }
    } catch (x) {
      const data = x.response?.data;
      if (data?.state) {
        setVerifyResult(data);
      } else {
        setVerifyResult({ state: 'invalid', message: errMsg(x) });
      }
    } finally {
      setVerifyBusy(false);
    }
  }, [verifyInput]);

  const startCamera = async () => {
    if (!('BarcodeDetector' in window)) {
      notify('Live camera QR scanning is supported in Chrome/Edge. Paste the QR code or type IMV-XXXX-XXXX instead.', false);
      return;
    }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: 'environment' } });
      streamRef.current = stream;
      setCamActive(true);
      window.setTimeout(() => {
        if (videoRef.current) {
          videoRef.current.srcObject = stream;
          videoRef.current.play().catch(() => {});
        }
      }, 60);
      const detector = new window.BarcodeDetector({ formats: ['qr_code'] });
      scanTimerRef.current = window.setInterval(async () => {
        const video = videoRef.current;
        if (!video || video.readyState < 2) return;
        try {
          const codes = await detector.detect(video);
          if (codes.length && codes[0].rawValue) {
            const val = codes[0].rawValue;
            setVerifyInput(val);
            stopCamera();
            runVerify(val, false);
          }
        } catch {}
      }, 450);
    } catch {
      notify('Camera access was blocked or unavailable. Paste the QR code or type the ticket code.', false);
      stopCamera();
    }
  };

  const notify = (text, ok = false) => {
    setMsgOk(ok);
    setMsg(text);
    window.clearTimeout(notify._t);
    notify._t = window.setTimeout(() => setMsg(''), 4000);
  };

  const loadAll = useCallback(async () => {
    setLoading(true);
    try {
      const [s, m, t, sh, b, u, r] = await Promise.all([
        api.get('/admin/stats'),
        api.get('/admin/movies'),
        api.get('/admin/theatres'),
        api.get('/admin/shows'),
        api.get('/admin/bookings'),
        api.get('/admin/users'),
        api.get('/admin/reviews'),
      ]);
      setStats(s.data);
      setMovies(m.data);
      setTheatres(t.data);
      setShows(sh.data);
      setBookings(b.data);
      setUsers(u.data);
      setReviews(r.data);
    } catch (e) {
      notify(errMsg(e), false);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { loadAll(); }, [loadAll]);

  const filteredMovies = useMemo(() => {
    const q = movieQuery.trim().toLowerCase();
    if (!q) return movies;
    return movies.filter((m) =>
      m.title.toLowerCase().includes(q) ||
      (m.language || '').toLowerCase().includes(q) ||
      (m.genres || []).some((g) => g.toLowerCase().includes(q))
    );
  }, [movies, movieQuery]);

  const filteredShows = useMemo(() => {
    if (!showMovieFilter) return shows;
    return shows.filter((s) => s.movie?._id === showMovieFilter);
  }, [shows, showMovieFilter]);

  const filteredBookings = useMemo(() => {
    if (bookingFilter === 'all') return bookings;
    return bookings.filter((b) => b.status === bookingFilter);
  }, [bookings, bookingFilter]);

  const maxMovieRev = Math.max(1, ...(stats?.revenueByMovie || []).map((x) => x.revenue));

  // Movies handlers
  const submitMovie = async (e) => {
    e.preventDefault();
    const payload = {
      title: movieForm.title.trim(),
      language: movieForm.language.trim(),
      duration: Number(movieForm.duration),
      releaseDate: movieForm.releaseDate || undefined,
      genres: movieForm.genres.split(',').map((s) => s.trim()).filter(Boolean),
      cast: movieForm.cast.split(',').map((s) => s.trim()).filter(Boolean),
      description: movieForm.description.trim(),
    };
    try {
      if (editingMovieId) {
        await api.put(`/admin/movies/${editingMovieId}`, payload);
        notify('Movie updated.', true);
      } else {
        await api.post('/admin/movies', payload);
        notify('Movie added.', true);
      }
      setMovieForm(emptyMovie);
      setEditingMovieId(null);
      await loadAll();
    } catch (x) {
      notify(errMsg(x), false);
    }
  };

  const editMovie = (m) => {
    setEditingMovieId(m._id);
    setMovieForm({
      title: m.title || '',
      language: m.language || '',
      duration: m.duration || 120,
      releaseDate: toDateInput(m.releaseDate),
      genres: (m.genres || []).join(', '),
      cast: (m.cast || []).join(', '),
      description: m.description || '',
    });
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const deleteMovie = async (m) => {
    if (!window.confirm(`Delete "${m.title}" and all of its shows?`)) return;
    try {
      await api.delete(`/admin/movies/${m._id}`);
      notify(`Deleted "${m.title}".`, true);
      await loadAll();
    } catch (x) {
      notify(errMsg(x), false);
    }
  };

  // Theatres handlers
  const submitTheatre = async (e) => {
    e.preventDefault();
    const payload = {
      name: theatreForm.name.trim(),
      city: theatreForm.city.trim(),
      area: theatreForm.area.trim(),
      address: theatreForm.address.trim(),
      lat: theatreForm.lat !== '' ? Number(theatreForm.lat) : undefined,
      lng: theatreForm.lng !== '' ? Number(theatreForm.lng) : undefined,
      rows: Number(theatreForm.rows),
      cols: Number(theatreForm.cols),
    };
    try {
      if (editingTheatreId) {
        await api.put(`/admin/theatres/${editingTheatreId}`, payload);
        notify('Theatre updated.', true);
      } else {
        await api.post('/admin/theatres', payload);
        notify('Theatre added.', true);
      }
      setTheatreForm(emptyTheatre);
      setEditingTheatreId(null);
      await loadAll();
    } catch (x) {
      notify(errMsg(x), false);
    }
  };

  const editTheatre = (t) => {
    setEditingTheatreId(t._id);
    setTheatreForm({
      name: t.name,
      city: t.city || '',
      area: t.area || '',
      address: t.address || '',
      lat: t.lat ?? '',
      lng: t.lng ?? '',
      rows: t.rows,
      cols: t.cols,
    });
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const deleteTheatre = async (t) => {
    if (!window.confirm(`Delete theatre "${t.name}"?`)) return;
    try {
      await api.delete(`/admin/theatres/${t._id}`);
      notify(`Deleted "${t.name}".`, true);
      await loadAll();
    } catch (x) {
      notify(errMsg(x), false);
    }
  };

  // Shows handlers
  const submitShow = async (e) => {
    e.preventDefault();
    try {
      if (editingShowId) {
        await api.put(`/admin/shows/${editingShowId}`, {
          startTime: new Date(showForm.startTime).toISOString(),
          price: Number(showForm.price),
        });
        notify('Show updated.', true);
      } else {
        await api.post('/admin/shows', {
          movie: showForm.movie || movies[0]?._id,
          theatre: showForm.theatre || theatres[0]?._id,
          startTime: new Date(showForm.startTime).toISOString(),
          price: Number(showForm.price),
        });
        notify('Show scheduled.', true);
      }
      setShowForm(emptyShow);
      setEditingShowId(null);
      await loadAll();
    } catch (x) {
      notify(errMsg(x), false);
    }
  };

  const editShow = (s) => {
    setEditingShowId(s._id);
    setShowForm({
      movie: s.movie?._id || '',
      theatre: s.theatre?._id || '',
      startTime: toLocalInput(s.startTime),
      price: s.price,
    });
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const deleteShow = async (s) => {
    if (!window.confirm('Delete this show?')) return;
    try {
      await api.delete(`/admin/shows/${s._id}`);
      notify('Show deleted.', true);
      await loadAll();
    } catch (x) {
      notify(errMsg(x), false);
    }
  };

  // Booking handler
  const cancelBooking = async (b) => {
    if (!window.confirm(`Cancel booking ${b._id} and release seats ${b.seats.join(', ')}?`)) return;
    try {
      await api.patch(`/admin/bookings/${b._id}/cancel`);
      notify('Booking cancelled and seats released.', true);
      await loadAll();
    } catch (x) {
      notify(errMsg(x), false);
    }
  };

  // User role handler
  const toggleRole = async (u) => {
    const nextRole = u.role === 'admin' ? 'user' : 'admin';
    if (!window.confirm(`Change ${u.email} role to "${nextRole}"?`)) return;
    try {
      await api.patch(`/admin/users/${u._id}/role`, { role: nextRole });
      notify(`${u.email} is now ${nextRole}.`, true);
      await loadAll();
    } catch (x) {
      notify(errMsg(x), false);
    }
  };

  // Review handler
  const deleteReview = async (r) => {
    if (!window.confirm(`Delete review by ${r.user?.name || 'user'}?`)) return;
    try {
      await api.delete(`/admin/reviews/${r._id}`);
      notify('Review removed.', true);
      await loadAll();
    } catch (x) {
      notify(errMsg(x), false);
    }
  };

  const exportBookingsCsv = () => {
    downloadCsv(
      'imovies-bookings-report.csv',
      ['Booking ID', 'Status', 'User', 'Email', 'Movie', 'Theatre', 'Show Time', 'Seats', 'Amount (INR)', 'Payment ID', 'Booked At'],
      filteredBookings.map((b) => [
        b._id,
        b.status,
        b.user?.name || 'Deleted user',
        b.user?.email || '',
        b.show?.movie?.title || 'Deleted movie',
        b.show?.theatre?.name || 'Deleted theatre',
        b.show?.startTime ? new Date(b.show.startTime).toISOString() : '',
        (b.seats || []).join(' '),
        b.amount || 0,
        b.paymentId || '',
        b.createdAt ? new Date(b.createdAt).toISOString() : '',
      ])
    );
  };

  const exportRevenueCsv = () => {
    downloadCsv(
      'imovies-revenue-by-movie.csv',
      ['Movie', 'Confirmed Bookings', 'Tickets Sold', 'Revenue (INR)'],
      (stats?.revenueByMovie || []).map((m) => [m.title, m.bookings, m.tickets, m.revenue])
    );
  };

  return (
    <Page>
      <div className="admin-head">
        <div>
          <h1 className="title">Admin dashboard</h1>
          <p className="meta">Manage movies, theatres, showtimes, bookings, users, reviews, and revenue reports.</p>
        </div>
        <button className="btn sm teal" onClick={loadAll} disabled={loading}>
          {loading ? 'Refreshing...' : 'Refresh data'}
        </button>
      </div>

      <div className="chips">
        {TABS.map(([id, label]) => (
          <button key={id} className={'chip' + (tab === id ? ' on' : '')} onClick={() => setTab(id)}>
            {tab === id && <motion.span layoutId="admin-tab" className="chip-bg" />}
            <span>{label}</span>
          </button>
        ))}
      </div>

      {msg && (
        <motion.div className={'toast' + (msgOk ? ' ok' : '')} initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }}>
          {msg}
        </motion.div>
      )}

      {tab === 'overview' && stats && (
        <>
          <div className="admin-stats">
            <div className="stat-card accent">
              <div className="stat-label">Total revenue</div>
              <div className="stat-val">₹{stats.revenue.toLocaleString('en-IN')}</div>
            </div>
            <div className="stat-card">
              <div className="stat-label">Confirmed bookings</div>
              <div className="stat-val">{stats.bookings}</div>
            </div>
            <div className="stat-card">
              <div className="stat-label">Tickets sold</div>
              <div className="stat-val">{stats.tickets}</div>
            </div>
            <div className="stat-card">
              <div className="stat-label">Checked in (QR)</div>
              <div className="stat-val">{stats.verifiedBookings || 0}</div>
            </div>
            <div className="stat-card">
              <div className="stat-label">Cancelled</div>
              <div className="stat-val">{stats.cancelledBookings}</div>
            </div>
            <div className="stat-card">
              <div className="stat-label">Movies</div>
              <div className="stat-val">{stats.movies}</div>
            </div>
            <div className="stat-card">
              <div className="stat-label">Theatres</div>
              <div className="stat-val">{stats.theatres}</div>
            </div>
            <div className="stat-card">
              <div className="stat-label">Shows</div>
              <div className="stat-val">{stats.shows}</div>
            </div>
            <div className="stat-card">
              <div className="stat-label">Users / Reviews</div>
              <div className="stat-val">{stats.users} / {stats.reviews}</div>
            </div>
          </div>

          <section className="admin-panel">
            <div className="admin-head">
              <h2>Revenue by movie</h2>
              <button className="btn sm" onClick={exportRevenueCsv} disabled={!stats.revenueByMovie?.length}>
                Export CSV
              </button>
            </div>
            {stats.revenueByMovie?.length ? (
              <div className="table-wrap">
                <table className="admin-table">
                  <thead>
                    <tr><th>Movie</th><th>Bookings</th><th>Tickets</th><th>Revenue</th><th style={{ width: '32%' }}>Share</th></tr>
                  </thead>
                  <tbody>
                    {stats.revenueByMovie.map((r) => (
                      <tr key={r._id}>
                        <td><b>{r.title}</b></td>
                        <td>{r.bookings}</td>
                        <td>{r.tickets}</td>
                        <td className="gold"><b>₹{r.revenue.toLocaleString('en-IN')}</b></td>
                        <td>
                          <div className="bar-track">
                            <div className="bar-fill" style={{ width: `${Math.round((r.revenue / maxMovieRev) * 100)}%` }} />
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            ) : (
              <p className="empty">No confirmed bookings yet.</p>
            )}
          </section>
        </>
      )}

      {tab === 'verify' && (
        <section className="admin-panel">
          <div className="admin-head">
            <div>
              <h2>QR Ticket Verification</h2>
              <p className="meta" style={{ margin: '2px 0 0' }}>
                Scan a guest&apos;s QR code with your camera, paste the signed payload, or enter the code (e.g. <code>IMV-XXXX-XXXX</code>).
              </p>
            </div>
            <button
              type="button"
              className={'btn sm ' + (camActive ? 'danger' : 'teal')}
              onClick={camActive ? stopCamera : startCamera}
            >
              {camActive ? 'Stop camera' : 'Scan QR with camera'}
            </button>
          </div>

          {camActive && (
            <div className="scanner-wrap">
              <video ref={videoRef} className="scanner-video" muted playsInline />
              <div className="scanner-frame" aria-hidden="true" />
              <p className="meta" style={{ textAlign: 'center', marginTop: 8 }}>Point your camera at the IMovies ticket QR code…</p>
            </div>
          )}

          <form
            className="verify-bar"
            onSubmit={(e) => { e.preventDefault(); runVerify(verifyInput, false); }}
          >
            <input
              className="search"
              style={{ maxWidth: 'none', flex: 1 }}
              placeholder="Paste QR code (IMOVIES:IMV-XXXX-XXXX:SIG) or type ticket code..."
              value={verifyInput}
              onChange={(e) => setVerifyInput(e.target.value)}
            />
            <button className="btn sm outline" type="submit" disabled={verifyBusy}>
              {verifyBusy ? 'Checking…' : 'Check ticket'}
            </button>
            <button
              className="btn sm"
              type="button"
              disabled={verifyBusy || !verifyInput.trim()}
              onClick={() => runVerify(verifyInput, true)}
            >
              Verify & check in
            </button>
            {verifyResult && (
              <button
                type="button"
                className="ghost"
                onClick={() => { setVerifyInput(''); setVerifyResult(null); }}
              >
                Clear
              </button>
            )}
          </form>

          {verifyResult && (() => {
            const st = verifyResult.state;
            const tone =
              st === 'valid' || st === 'checked_in' ? 'ok'
                : st === 'already_verified' ? 'warn'
                : 'bad';
            const heading =
              st === 'checked_in' ? '✓ Ticket Verified & Checked In'
                : st === 'valid' ? '✓ Valid Ticket — Ready for Entry'
                : st === 'already_verified' ? '⚠ Already Checked In'
                : st === 'cancelled' ? '✕ Ticket Cancelled'
                : st === 'tampered' ? '✕ Forged / Tampered QR Code'
                : '✕ Invalid Ticket';
            const b = verifyResult.booking;
            return (
              <motion.div
                key={`${st}-${b?._id || 'none'}`}
                className={`verify-card ${tone}`}
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
              >
                <div className="verify-card-body">
                  <h3>{heading}</h3>
                  <p className="meta" style={{ margin: '4px 0 14px' }}>{verifyResult.message}</p>

                  {b && (
                    <div className="verify-grid">
                      <div><span>Movie</span><b>{b.show?.movie?.title || '—'}</b></div>
                      <div><span>Seats</span><b className="gold">{(b.seats || []).join(', ')}</b></div>
                      <div><span>Theatre</span><b>{b.show?.theatre?.name || '—'}{b.show?.theatre?.city ? ` (${b.show.theatre.city})` : ''}</b></div>
                      <div><span>Showtime</span><b>{b.show?.startTime ? when(b.show.startTime) : '—'}</b></div>
                      <div><span>Guest</span><b>{b.user?.name || '—'} ({b.user?.email || '—'})</b></div>
                      <div><span>Ticket code</span><b>{b.ticketCode}</b></div>
                      <div><span>Payment</span><b>₹{b.amount} · {b.paymentId}</b></div>
                      <div>
                        <span>Gate status</span>
                        <b>
                          {b.verifiedAt
                            ? `Checked in ${when(b.verifiedAt)}${b.verifiedBy?.name ? ` by ${b.verifiedBy.name}` : ''}`
                            : b.status === 'cancelled' ? 'Cancelled' : 'Not checked in yet'}
                        </b>
                      </div>
                    </div>
                  )}

                  {st === 'valid' && b && (
                    <div style={{ marginTop: 18 }}>
                      <button
                        type="button"
                        className="btn teal"
                        disabled={verifyBusy}
                        onClick={() => runVerify(b.qrPayload || b.ticketCode, true)}
                      >
                        ✓ Confirm check-in & admit guest
                      </button>
                    </div>
                  )}
                </div>

                {b?.qrPayload && b.status === 'confirmed' && (
                  <div className="verify-qr-col">
                    <TicketQR value={b.qrPayload} size={132} label={`QR for ${b.ticketCode}`} />
                    <span className="meta" style={{ fontSize: '.78rem', margin: 0 }}>{b.ticketCode}</span>
                  </div>
                )}
              </motion.div>
            );
          })()}
        </section>
      )}

      {tab === 'movies' && (
        <>
          <section className="admin-panel">
            <h2>{editingMovieId ? 'Edit movie' : 'Add movie'}</h2>
            <form className="admin-form" onSubmit={submitMovie}>
              <label>Title<input className="search" required value={movieForm.title} onChange={(e) => setMovieForm({ ...movieForm, title: e.target.value })} /></label>
              <label>Language<input className="search" value={movieForm.language} onChange={(e) => setMovieForm({ ...movieForm, language: e.target.value })} /></label>
              <label>Duration (min)<input className="search" type="number" min="1" value={movieForm.duration} onChange={(e) => setMovieForm({ ...movieForm, duration: e.target.value })} /></label>
              <label>Release date<input className="search" type="date" value={movieForm.releaseDate} onChange={(e) => setMovieForm({ ...movieForm, releaseDate: e.target.value })} /></label>
              <label>Genres (comma-separated)<input className="search" placeholder="Drama, Thriller" value={movieForm.genres} onChange={(e) => setMovieForm({ ...movieForm, genres: e.target.value })} /></label>
              <label>Cast (comma-separated)<input className="search" placeholder="Actor 1, Actor 2" value={movieForm.cast} onChange={(e) => setMovieForm({ ...movieForm, cast: e.target.value })} /></label>
              <label className="full">Description<textarea className="search" value={movieForm.description} onChange={(e) => setMovieForm({ ...movieForm, description: e.target.value })} /></label>
              <div className="full admin-form-actions">
                <button className="btn sm">{editingMovieId ? 'Save changes' : 'Add movie'}</button>
                {editingMovieId && (
                  <button type="button" className="ghost" onClick={() => { setEditingMovieId(null); setMovieForm(emptyMovie); }}>
                    Cancel edit
                  </button>
                )}
              </div>
            </form>
          </section>

          <section className="admin-panel">
            <div className="admin-head">
              <h2>All movies ({filteredMovies.length})</h2>
              <input className="search" style={{ maxWidth: 280 }} placeholder="Filter movies..." value={movieQuery} onChange={(e) => setMovieQuery(e.target.value)} />
            </div>
            <div className="table-wrap">
              <table className="admin-table">
                <thead>
                  <tr><th>Title</th><th>Genres</th><th>Language</th><th>Duration</th><th>Release</th><th>Actions</th></tr>
                </thead>
                <tbody>
                  {filteredMovies.map((m) => (
                    <tr key={m._id}>
                      <td><b>{m.title}</b></td>
                      <td>{(m.genres || []).join(', ') || '—'}</td>
                      <td>{m.language || '—'}</td>
                      <td>{m.duration ? `${m.duration} min` : '—'}</td>
                      <td>{m.releaseDate ? toDateInput(m.releaseDate) : '—'}</td>
                      <td>
                        <div className="row-actions">
                          <button className="btn sm teal" onClick={() => editMovie(m)}>Edit</button>
                          <button className="btn sm danger" onClick={() => deleteMovie(m)}>Delete</button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>
        </>
      )}

      {tab === 'theatres' && (
        <>
          <section className="admin-panel">
            <h2>{editingTheatreId ? 'Edit theatre' : 'Add theatre'}</h2>
            <form className="admin-form" onSubmit={submitTheatre}>
              <label>Theatre name<input className="search" required value={theatreForm.name} onChange={(e) => setTheatreForm({ ...theatreForm, name: e.target.value })} /></label>
              <label>City<select className="search" value={theatreForm.city} onChange={(e) => setTheatreForm({ ...theatreForm, city: e.target.value })}><option value="Delhi">Delhi</option><option value="Noida">Noida</option><option value="Gurugram">Gurugram</option><option value="Ghaziabad">Ghaziabad</option></select></label>
              <label>Area / Mall<input className="search" placeholder="e.g. Connaught Place, Sector 18" value={theatreForm.area} onChange={(e) => setTheatreForm({ ...theatreForm, area: e.target.value })} /></label>
              <label>Rows (1–26)<input className="search" type="number" min="1" max="26" required value={theatreForm.rows} onChange={(e) => setTheatreForm({ ...theatreForm, rows: e.target.value })} /></label>
              <label>Cols (1–30)<input className="search" type="number" min="1" max="30" required value={theatreForm.cols} onChange={(e) => setTheatreForm({ ...theatreForm, cols: e.target.value })} /></label>
              <label>Latitude (optional)<input className="search" type="number" step="any" placeholder="28.6328" value={theatreForm.lat} onChange={(e) => setTheatreForm({ ...theatreForm, lat: e.target.value })} /></label>
              <label>Longitude (optional)<input className="search" type="number" step="any" placeholder="77.2197" value={theatreForm.lng} onChange={(e) => setTheatreForm({ ...theatreForm, lng: e.target.value })} /></label>
              <label className="full">Full address (used for Google Maps)<input className="search" placeholder="Full street address, mall, city, PIN code" value={theatreForm.address} onChange={(e) => setTheatreForm({ ...theatreForm, address: e.target.value })} /></label>
              <div className="full admin-form-actions">
                <button className="btn sm">{editingTheatreId ? 'Save changes' : 'Add theatre'}</button>
                <span className="meta">{Number(theatreForm.rows || 0) * Number(theatreForm.cols || 0)} total seats</span>
                {editingTheatreId && (
                  <button type="button" className="ghost" onClick={() => { setEditingTheatreId(null); setTheatreForm(emptyTheatre); }}>
                    Cancel edit
                  </button>
                )}
              </div>
            </form>
          </section>

          <section className="admin-panel">
            <h2>All theatres ({theatres.length})</h2>
            <div className="table-wrap">
              <table className="admin-table">
                <thead>
                  <tr><th>Name</th><th>City & Area</th><th>Address</th><th>Seats</th><th>Actions</th></tr>
                </thead>
                <tbody>
                  {theatres.map((t) => (
                    <tr key={t._id}>
                      <td><b>{t.name}</b></td>
                      <td>
                        <span className={'pill ' + (t.city === 'Noida' ? 'warn' : 'ok')}>{t.city || '—'}</span>
                        {t.area && <div className="meta" style={{ margin: '3px 0 0', fontSize: '.78rem' }}>{t.area}</div>}
                      </td>
                      <td style={{ maxWidth: 260, fontSize: '.84rem', color: 'var(--muted)' }}>{t.address || '—'}</td>
                      <td>{t.rows * t.cols} ({t.rows}×{t.cols})</td>
                      <td>
                        <div className="row-actions">
                          <a className="btn sm outline" href={mapsOpenUrl(t)} target="_blank" rel="noreferrer">Map ↗</a>
                          <button className="btn sm teal" onClick={() => editTheatre(t)}>Edit</button>
                          <button className="btn sm danger" onClick={() => deleteTheatre(t)}>Delete</button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>
        </>
      )}

      {tab === 'shows' && (
        <>
          <section className="admin-panel">
            <h2>{editingShowId ? 'Edit show' : 'Schedule show'}</h2>
            <form className="admin-form" onSubmit={submitShow}>
              <label>
                Movie
                <select
                  className="search"
                  disabled={!!editingShowId}
                  value={showForm.movie || movies[0]?._id || ''}
                  onChange={(e) => setShowForm({ ...showForm, movie: e.target.value })}
                >
                  {movies.map((m) => <option key={m._id} value={m._id}>{m.title}</option>)}
                </select>
              </label>
              <label>
                Theatre
                <select
                  className="search"
                  disabled={!!editingShowId}
                  value={showForm.theatre || theatres[0]?._id || ''}
                  onChange={(e) => setShowForm({ ...showForm, theatre: e.target.value })}
                >
                  {theatres.map((t) => <option key={t._id} value={t._id}>{t.name} ({t.rows * t.cols} seats)</option>)}
                </select>
              </label>
              <label>Start time<input className="search" type="datetime-local" required value={showForm.startTime} onChange={(e) => setShowForm({ ...showForm, startTime: e.target.value })} /></label>
              <label>Ticket price (₹)<input className="search" type="number" min="0" required value={showForm.price} onChange={(e) => setShowForm({ ...showForm, price: e.target.value })} /></label>
              <div className="full admin-form-actions">
                <button className="btn sm" disabled={!movies.length || !theatres.length}>
                  {editingShowId ? 'Save show' : 'Add show'}
                </button>
                {editingShowId && (
                  <button type="button" className="ghost" onClick={() => { setEditingShowId(null); setShowForm(emptyShow); }}>
                    Cancel edit
                  </button>
                )}
              </div>
            </form>
          </section>

          <section className="admin-panel">
            <div className="admin-head">
              <h2>Shows & seat occupancy ({filteredShows.length})</h2>
              <select className="search" style={{ maxWidth: 260, background: '#1c0710' }} value={showMovieFilter} onChange={(e) => setShowMovieFilter(e.target.value)}>
                <option value="">All movies</option>
                {movies.map((m) => <option key={m._id} value={m._id}>{m.title}</option>)}
              </select>
            </div>
            <div className="table-wrap">
              <table className="admin-table">
                <thead>
                  <tr><th>Movie</th><th>Theatre</th><th>Showtime</th><th>Price</th><th>Occupancy</th><th>Actions</th></tr>
                </thead>
                <tbody>
                  {filteredShows.map((s) => {
                    const cap = s.theatre ? s.theatre.rows * s.theatre.cols : 0;
                    const booked = s.bookedSeats?.length || 0;
                    const pct = cap ? Math.round((booked / cap) * 100) : 0;
                    return (
                      <tr key={s._id}>
                        <td><b>{s.movie?.title || 'Deleted movie'}</b></td>
                        <td>{s.theatre?.name || 'Deleted theatre'}</td>
                        <td>{when(s.startTime)}</td>
                        <td className="gold">₹{s.price}</td>
                        <td>
                          {booked} / {cap} ({pct}%)
                          <div className="bar-track"><div className="bar-fill" style={{ width: `${pct}%` }} /></div>
                        </td>
                        <td>
                          <div className="row-actions">
                            <button className="btn sm teal" onClick={() => editShow(s)}>Edit</button>
                            <button className="btn sm danger" disabled={booked > 0} onClick={() => deleteShow(s)}>Delete</button>
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </section>
        </>
      )}

      {tab === 'bookings' && (
        <section className="admin-panel">
          <div className="admin-head">
            <h2>Bookings & payments ({filteredBookings.length})</h2>
            <div className="row-actions">
              {['all', 'confirmed', 'cancelled'].map((st) => (
                <button key={st} className={'chip' + (bookingFilter === st ? ' on' : '')} onClick={() => setBookingFilter(st)}>
                  {bookingFilter === st && <span className="chip-bg" />}
                  <span>{st[0].toUpperCase() + st.slice(1)}</span>
                </button>
              ))}
              <button className="btn sm" onClick={exportBookingsCsv} disabled={!filteredBookings.length}>Export CSV</button>
            </div>
          </div>
          {filteredBookings.length ? (
            <div className="table-wrap">
              <table className="admin-table">
                <thead>
                  <tr><th>User</th><th>Ticket & Movie</th><th>Showtime</th><th>Seats</th><th>Amount</th><th>Status</th><th>Action</th></tr>
                </thead>
                <tbody>
                  {filteredBookings.map((b) => (
                    <tr key={b._id}>
                      <td><b>{b.user?.name || 'Deleted user'}</b><div className="meta" style={{ margin: 0, fontSize: '.8rem' }}>{b.user?.email}</div></td>
                      <td>
                        <b>{b.show?.movie?.title || 'Deleted movie'}</b>
                        <div className="meta" style={{ margin: 0, fontSize: '.8rem' }}>{b.show?.theatre?.name}</div>
                        {b.ticketCode && <div className="meta" style={{ margin: '2px 0 0', fontSize: '.76rem', color: 'var(--amber)' }}>{b.ticketCode}</div>}
                      </td>
                      <td>{b.show?.startTime ? when(b.show.startTime) : '—'}</td>
                      <td>{(b.seats || []).join(', ')}</td>
                      <td className="gold"><b>₹{b.amount}</b><div className="meta" style={{ margin: 0, fontSize: '.74rem' }}>{b.paymentId || '—'}</div></td>
                      <td>
                        <div style={{ display: 'flex', flexDirection: 'column', gap: 4, alignItems: 'flex-start' }}>
                          <span className={'pill ' + (b.status === 'confirmed' ? 'ok' : 'bad')}>{b.status}</span>
                          {b.verifiedAt && <span className="pill warn">✓ Checked in</span>}
                        </div>
                      </td>
                      <td>
                        <div className="row-actions">
                          {b.status === 'confirmed' && b.ticketCode && (
                            <button
                              className="btn sm teal"
                              onClick={() => {
                                const code = b.qrPayload || b.ticketCode;
                                setVerifyInput(code);
                                setTab('verify');
                                runVerify(code, false);
                              }}
                            >
                              {b.verifiedAt ? 'Inspect' : 'Verify'}
                            </button>
                          )}
                          {b.status === 'confirmed' && !b.verifiedAt ? (
                            <button className="btn sm danger" onClick={() => cancelBooking(b)}>Cancel</button>
                          ) : null}
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : (
            <p className="empty">No bookings match this filter.</p>
          )}
        </section>
      )}

      {tab === 'users' && (
        <>
          <section className="admin-panel">
            <h2>Users ({users.length})</h2>
            <div className="table-wrap">
              <table className="admin-table">
                <thead>
                  <tr><th>Name</th><th>Email</th><th>Role</th><th>Bookings</th><th>Spent</th><th>Action</th></tr>
                </thead>
                <tbody>
                  {users.map((u) => (
                    <tr key={u._id}>
                      <td><b>{u.name}</b></td>
                      <td>{u.email}</td>
                      <td><span className={'pill ' + (u.role === 'admin' ? 'warn' : 'ok')}>{u.role}</span></td>
                      <td>{u.bookings}</td>
                      <td className="gold">₹{u.spent.toLocaleString('en-IN')}</td>
                      <td>
                        <button
                          className="btn sm teal"
                          disabled={u._id === me?.id}
                          onClick={() => toggleRole(u)}
                        >
                          {u._id === me?.id ? 'You' : u.role === 'admin' ? 'Make user' : 'Make admin'}
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>

          <section className="admin-panel">
            <h2>Review moderation ({reviews.length})</h2>
            {reviews.length ? (
              <div className="table-wrap">
                <table className="admin-table">
                  <thead>
                    <tr><th>Movie</th><th>User</th><th>Rating</th><th>Comment</th><th>Action</th></tr>
                  </thead>
                  <tbody>
                    {reviews.map((r) => (
                      <tr key={r._id}>
                        <td><b>{r.movie?.title || 'Deleted movie'}</b></td>
                        <td>{r.user?.name || 'Deleted user'}</td>
                        <td className="gold">{'★'.repeat(r.rating)}{'☆'.repeat(5 - r.rating)}</td>
                        <td>{r.comment || '—'}</td>
                        <td><button className="btn sm danger" onClick={() => deleteReview(r)}>Delete</button></td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            ) : (
              <p className="empty">No reviews yet.</p>
            )}
          </section>
        </>
      )}

      {!msg && <Toast msg="" />}
    </Page>
  );
}
