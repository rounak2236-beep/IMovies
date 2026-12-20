import { useEffect, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { AnimatePresence, motion } from 'framer-motion';
import api, { errMsg, when } from '../api';
import { Page, Toast } from '../components/ui.jsx';
import TicketQR from '../components/TicketQR.jsx';

export default function Seats() {
  const { showId } = useParams(), nav = useNavigate();
  const [show, setShow] = useState(null), [sel, setSel] = useState([]), [method, setMethod] = useState('UPI');
  const [fail, setFail] = useState(false), [busy, setBusy] = useState(false), [done, setDone] = useState(null), [err, setErr] = useState('');
  const load = () => api.get('/shows/' + showId).then((r) => setShow(r.data)).catch((e) => setErr(errMsg(e)));
  useEffect(() => { load(); }, [showId]);
  if (!show) return <Page><Toast msg={err} /></Page>;
  const { rows, cols } = show.theatre;
  const toggle = (id) => setSel((s) => s.includes(id) ? s.filter((x) => x !== id) : s.length < 8 ? [...s, id] : (setErr('You can book up to 8 seats at once'), s));
  const pay = async () => {
    setBusy(true); setErr('');
    try {
      const r = await api.post('/bookings', { showId, seats: sel, payment: { method, simulateFail: fail } });
      setDone(r.data);
    } catch (e) { setErr(errMsg(e)); setSel([]); load(); }
    setBusy(false);
  };
  return (
    <Page>
      <h1 className="title">{show.movie.title}</h1>
      <p className="meta">{show.theatre.name} · {when(show.startTime)} · ₹{show.price} per seat</p>
      <div className="hall">
        <div className="beam" aria-hidden="true" />
        <div className="screen">Screen</div>
        <div className="seatmap">
          {Array.from({ length: rows }, (_, r) => (
            <div className="seatrow" key={r}>
              <span className="rowlabel">{String.fromCharCode(65 + r)}</span>
              {Array.from({ length: cols }, (_, c) => {
                const id = String.fromCharCode(65 + r) + (c + 1), taken = show.bookedSeats.includes(id), on = sel.includes(id);
                return (
                  <motion.button key={id} disabled={taken} aria-label={`Seat ${id}${taken ? ', booked' : ''}`} aria-pressed={on}
                    className={'seat' + (taken ? ' taken' : '') + (on ? ' on' : '') + (c + 1 === Math.floor(cols / 2) ? ' aisle' : '')}
                    initial={{ opacity: 0, scale: 0.4 }} animate={{ opacity: 1, scale: on ? 1.15 : 1 }} transition={{ delay: (r + c) * 0.015, type: 'spring', stiffness: 300, damping: 18 }}
                    whileHover={taken ? {} : { y: -3 }} whileTap={taken ? {} : { scale: 0.85 }} onClick={() => toggle(id)} />
                );
              })}
            </div>
          ))}
        </div>
        <div className="legend"><span><i className="seat" /> Free</span><span><i className="seat on" /> Yours</span><span><i className="seat taken" /> Booked</span></div>
      </div>
      <div className="checkout">
        <div>
          <b>{sel.length ? sel.sort().join(', ') : 'No seats chosen yet'}</b>
          <motion.div key={sel.length} className="total" initial={{ scale: 1.25 }} animate={{ scale: 1 }}>₹{sel.length * show.price}</motion.div>
        </div>
        <div className="chips">
          {['UPI', 'Card', 'Wallet'].map((m) => (
            <button key={m} className={'chip' + (m === method ? ' on' : '')} onClick={() => setMethod(m)}>
              {m === method && <motion.span layoutId="pay-method" className="chip-bg" />}
              <span>{m}</span>
            </button>
          ))}
        </div>
        <label className="test"><input type="checkbox" checked={fail} onChange={(e) => setFail(e.target.checked)} /> Test a declined payment</label>
        <button className="btn" disabled={!sel.length || busy} onClick={pay}>{busy ? <span className="spin" /> : `Pay ₹${sel.length * show.price}`}</button>
      </div>
      <Toast msg={err} />
      <AnimatePresence>
        {done && (
          <motion.div className="overlay" initial={{ opacity: 0 }} animate={{ opacity: 1 }}>
            <motion.div className="success" initial={{ scale: 0.82 }} animate={{ scale: 1 }} transition={{ type: 'spring', damping: 14 }}>
              <svg viewBox="0 0 52 52" width="64"><motion.circle cx="26" cy="26" r="23" fill="none" stroke="#0f4c5a" strokeWidth="3" initial={{ pathLength: 0 }} animate={{ pathLength: 1 }} transition={{ duration: 0.5 }} />
                <motion.path d="M15 27l8 8 14-16" fill="none" stroke="#0f4c5a" strokeWidth="4" strokeLinecap="round" initial={{ pathLength: 0 }} animate={{ pathLength: 1 }} transition={{ delay: 0.4, duration: 0.35 }} /></svg>
              <h2>You&apos;re in.</h2>
              <p>Seats <b>{done.seats.join(', ')}</b> are yours for <b>{show.movie.title}</b>.<br />Payment ID {done.paymentId}</p>
              {done.qrPayload && (
                <>
                  <TicketQR value={done.qrPayload} size={142} label="Your entry QR code" />
                  <span className="t-code">{done.ticketCode}</span>
                </>
              )}
              <button className="btn" onClick={() => nav('/bookings')}>See my tickets</button>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </Page>
  );
}
