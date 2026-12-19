import { useEffect, useMemo, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { motion } from 'framer-motion';
import api, { errMsg } from '../api';
import { useAuth } from '../AuthContext.jsx';
import { mapsEmbedUrl, mapsOpenUrl, Page, Poster, Toast } from '../components/ui.jsx';

export default function Movie() {
  const { id } = useParams(), nav = useNavigate(), { user } = useAuth();
  const [m, setM] = useState(null), [shows, setShows] = useState([]), [reviews, setReviews] = useState([]);
  const [fav, setFav] = useState(false), [day, setDay] = useState(0), [city, setCity] = useState('All');
  const [mapTheatreId, setMapTheatreId] = useState(null);
  const [rating, setRating] = useState(0), [comment, setComment] = useState(''), [err, setErr] = useState('');

  const load = () => {
    api.get('/movies/' + id).then((r) => setM(r.data)).catch((e) => setErr(errMsg(e)));
    api.get('/reviews/movie/' + id).then((r) => setReviews(r.data));
  };

  useEffect(() => {
    load();
    api.get('/shows', { params: { movie: id } }).then((r) => setShows(r.data));
    if (user) api.get('/favorites').then((r) => setFav(r.data.includes(id)));
  }, [id]);

  const days = useMemo(() => [...new Set(shows.map((s) => new Date(s.startTime).toDateString()))], [shows]);
  const cities = useMemo(() => ['All', ...new Set(shows.map((s) => s.theatre?.city).filter(Boolean))], [shows]);

  const groupedByTheatre = useMemo(() => {
    const dayStr = days[day];
    const filtered = shows.filter((s) =>
      new Date(s.startTime).toDateString() === dayStr &&
      (city === 'All' || s.theatre?.city === city)
    );
    const map = new Map();
    for (const s of filtered) {
      if (!s.theatre) continue;
      const tid = s.theatre._id;
      if (!map.has(tid)) map.set(tid, { theatre: s.theatre, shows: [] });
      map.get(tid).shows.push(s);
    }
    return [...map.values()].sort((a, b) => a.theatre.city.localeCompare(b.theatre.city) || a.theatre.name.localeCompare(b.theatre.name));
  }, [shows, days, day, city]);

  if (!m) return <Page><Toast msg={err} /></Page>;

  const toggleFav = async () => {
    if (!user) return nav('/login');
    const r = await api.post('/favorites/' + id); setFav(r.data.favorite);
  };

  const submit = async () => {
    if (!user) return nav('/login');
    try { await api.post('/reviews/movie/' + id, { rating, comment }); setComment(''); load(); setErr(''); } catch (e) { setErr(errMsg(e)); }
  };

  return (
    <Page>
      <div className="detail">
        <Poster movie={m} big />
        <div>
          <h1 className="title">{m.title}</h1>
          <p className="meta">{m.genres.join(', ')} · {m.language} · {m.duration} min {m.avgRating && <>· <b className="gold">{m.avgRating}/5</b> from {m.reviewCount}</>}</p>
          <p className="desc">{m.description}</p>
          <p className="meta">Starring {m.cast.join(', ')}</p>
          <motion.button className="heart" whileTap={{ scale: 0.9 }} onClick={toggleFav}>{fav ? '♥ Saved' : '♡ Save for later'}</motion.button>
        </div>
      </div>

      <h2>Showtimes & Theatres</h2>
      {!shows.length ? <p className="empty">No upcoming shows for this film yet.</p> : (
        <>
          <div className="chips" style={{ marginBottom: 10 }}>
            {days.map((d, i) => (
              <button key={d} className={'chip' + (i === day ? ' on' : '')} onClick={() => setDay(i)}>
                {i === day && <motion.span layoutId="day" className="chip-bg" />}
                <span>{i === 0 ? 'Today' : d.slice(0, 10)}</span>
              </button>
            ))}
          </div>

          <div className="chips" style={{ marginTop: 0 }}>
            {cities.map((c) => (
              <button key={c} className={'chip' + (c === city ? ' on' : '')} onClick={() => setCity(c)}>
                {c === city && <motion.span layoutId="city" className="chip-bg" />}
                <span>{c === 'All' ? 'All cities (Delhi & Noida)' : c}</span>
              </button>
            ))}
          </div>

          {!groupedByTheatre.length ? (
            <p className="empty">No shows in {city} on this day. Try another city or date.</p>
          ) : (
            <div className="theatre-groups">
              {groupedByTheatre.map(({ theatre, shows: list }) => {
                const showMap = mapTheatreId === theatre._id;
                return (
                  <div key={theatre._id} className={'theatre-card' + (showMap ? ' active' : '')}>
                    <div className="theatre-head">
                      <div>
                        <div className="theatre-title">
                          <h3>{theatre.name}</h3>
                          {theatre.city && <span className={'pill ' + (theatre.city === 'Noida' ? 'warn' : 'ok')}>{theatre.city}</span>}
                          {theatre.area && <span className="meta" style={{ margin: 0, fontSize: '.86rem' }}>· {theatre.area}</span>}
                        </div>
                        <p className="theatre-addr">
                          📍 {theatre.address || `${theatre.name}, ${theatre.city || 'Delhi NCR'}`}
                        </p>
                      </div>
                      <div className="theatre-actions">
                        <button
                          type="button"
                          className={'btn sm ' + (showMap ? 'teal' : 'outline')}
                          onClick={() => setMapTheatreId(showMap ? null : theatre._id)}
                        >
                          {showMap ? 'Hide map' : 'View on map'}
                        </button>
                        <a
                          className="btn sm outline"
                          href={mapsOpenUrl(theatre)}
                          target="_blank"
                          rel="noreferrer"
                        >
                          Google Maps ↗
                        </a>
                      </div>
                    </div>

                    <div className="shows">
                      {list.map((s) => (
                        <button key={s._id} className="show" onClick={() => nav('/book/' + s._id)}>
                          <b>{new Date(s.startTime).toLocaleTimeString('en-IN', { hour: 'numeric', minute: '2-digit' })}</b>
                          <span className="meta" style={{ margin: 0, fontSize: '.78rem' }}>
                            {(theatre.rows * theatre.cols) - (s.bookedSeats?.length || 0)} seats left
                          </span>
                          <span className="gold">₹{s.price}</span>
                        </button>
                      ))}
                    </div>

                    {showMap && (
                      <div className="map-frame-wrap">
                        <iframe
                          className="map-frame"
                          title={`Map of ${theatre.name}`}
                          src={mapsEmbedUrl(theatre)}
                          loading="lazy"
                          referrerPolicy="no-referrer-when-downgrade"
                        />
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </>
      )}

      <h2>Reviews</h2>
      <div className="review-form">
        <div className="stars" role="radiogroup" aria-label="Your rating">{[1, 2, 3, 4, 5].map((n) => (
          <motion.button key={n} whileTap={{ scale: 1.3 }} className={n <= rating ? 'star on' : 'star'} onClick={() => setRating(n)} aria-label={n + ' stars'}>★</motion.button>
        ))}</div>
        <input className="search" placeholder="What did you think? (optional)" value={comment} onChange={(e) => setComment(e.target.value)} maxLength={500} />
        <button className="btn" disabled={!rating} onClick={submit}>Post review</button>
      </div>
      <Toast msg={err} />
      {reviews.map((r) => <div key={r._id} className="review"><b>{r.user?.name}</b> <span className="gold">{'★'.repeat(r.rating)}</span><p>{r.comment}</p></div>)}
    </Page>
  );
}
