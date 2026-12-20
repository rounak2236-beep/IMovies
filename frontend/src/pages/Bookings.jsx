import { useEffect, useState } from 'react';
import { motion } from 'framer-motion';
import { Link } from 'react-router-dom';
import api, { errMsg, when } from '../api';
import { Page, Toast } from '../components/ui.jsx';
import TicketQR from '../components/TicketQR.jsx';

export default function Bookings() {
  const [list, setList] = useState(null);
  const [err, setErr] = useState('');
  const [copiedId, setCopiedId] = useState('');

  const load = () =>
    api.get('/bookings/mine').then((r) => setList(r.data)).catch((e) => setErr(errMsg(e)));

  useEffect(() => { load(); }, []);

  const cancel = async (id) => {
    try {
      await api.patch(`/bookings/${id}/cancel`);
      setErr('');
      load();
    } catch (e) {
      setErr(errMsg(e));
    }
  };

  const copyCode = async (b) => {
    try {
      await navigator.clipboard.writeText(b.qrPayload || b.ticketCode);
      setCopiedId(b._id);
      window.setTimeout(() => setCopiedId(''), 2000);
    } catch {
      setErr('Could not copy automatically. Code: ' + b.ticketCode);
    }
  };

  return (
    <Page>
      <h1 className="title">My tickets</h1>
      <p className="meta">Show your ticket QR code at the cinema gate for instant verification and entry.</p>
      <Toast msg={err} />
      {list && !list.length && (
        <p className="empty">No tickets yet. <Link to="/" className="gold">Find a film to watch.</Link></p>
      )}
      {(list || []).map((b, i) => (
        <motion.div
          key={b._id}
          className={'ticket' + (b.status === 'cancelled' ? ' void' : '')}
          initial={{ opacity: 0, x: -30 }}
          animate={{ opacity: 1, x: 0 }}
          transition={{ delay: i * 0.06 }}
        >
          <div className="t-main">
            <div className="t-title-row">
              <h3>{b.show.movie.title}</h3>
              {b.status === 'confirmed' && b.verifiedAt && (
                <span className="t-verified">✓ Checked in</span>
              )}
              {b.status === 'cancelled' && (
                <span className="t-cancelled">Cancelled</span>
              )}
            </div>
            <p>
              <b>{b.show.theatre.name}</b>
              {b.show.theatre.city ? ` (${b.show.theatre.city})` : ''} · {when(b.show.startTime)}
            </p>
            {b.show.theatre.address && (
              <p className="meta" style={{ color: '#4d2b35', fontSize: '.84rem', margin: '2px 0 8px' }}>
                📍 {b.show.theatre.address}
              </p>
            )}
            <p className="meta" style={{ color: '#4d2b35' }}>
              Paid ₹{b.amount} · {b.paymentId}
            </p>
            {b.ticketCode && (
              <div className="t-code-row">
                <span className="t-code">{b.ticketCode}</span>
                {b.status === 'confirmed' && (
                  <button type="button" className="t-copy" onClick={() => copyCode(b)}>
                    {copiedId === b._id ? 'Copied QR!' : 'Copy QR code'}
                  </button>
                )}
              </div>
            )}
            {b.verifiedAt && (
              <p className="meta" style={{ color: '#0f4c5a', fontSize: '.8rem', marginTop: 6 }}>
                Verified at gate: {when(b.verifiedAt)}
              </p>
            )}
            {b.status === 'confirmed' && !b.verifiedAt && new Date(b.show.startTime) > new Date() && (
              <button className="ghost" style={{ marginTop: 8, paddingLeft: 0 }} onClick={() => cancel(b._id)}>
                Cancel booking
              </button>
            )}
          </div>

          <div className="t-stub t-stub-qr">
            {b.status === 'confirmed' && b.qrPayload && (
              <TicketQR value={b.qrPayload} size={108} label={`QR code for ${b.show.movie.title} ${b.ticketCode}`} />
            )}
            <div className="t-seats">
              <span>Seats</span>
              <b>{b.seats.join(' ')}</b>
            </div>
          </div>
        </motion.div>
      ))}
    </Page>
  );
}
