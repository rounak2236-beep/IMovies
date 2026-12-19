import { useEffect, useState } from 'react';
import { motion } from 'framer-motion';
import { Link } from 'react-router-dom';
import api, { errMsg, when } from '../api';
import { Page, Toast } from '../components/ui.jsx';

export default function Bookings() {
  const [list, setList] = useState(null), [err, setErr] = useState('');
  const load = () => api.get('/bookings/mine').then((r) => setList(r.data)).catch((e) => setErr(errMsg(e)));
  useEffect(() => { load(); }, []);
  const cancel = async (id) => { try { await api.patch(`/bookings/${id}/cancel`); setErr(''); load(); } catch (e) { setErr(errMsg(e)); } };
  return (
    <Page>
      <h1 className="title">My tickets</h1>
      <Toast msg={err} />
      {list && !list.length && <p className="empty">No tickets yet. <Link to="/" className="gold">Find a film to watch.</Link></p>}
      {(list || []).map((b, i) => (
        <motion.div key={b._id} className={'ticket' + (b.status === 'cancelled' ? ' void' : '')} initial={{ opacity: 0, x: -40 }} animate={{ opacity: 1, x: 0 }} transition={{ delay: i * 0.08 }}>
          <div className="t-main">
            <h3>{b.show.movie.title}</h3>
            <p>{b.show.theatre.name} · {when(b.show.startTime)}</p>
            <p className="meta">Paid ₹{b.amount} · {b.paymentId}</p>
            {b.status === 'confirmed' && new Date(b.show.startTime) > new Date() && <button className="ghost" onClick={() => cancel(b._id)}>Cancel booking</button>}
            {b.status === 'cancelled' && <b>Cancelled</b>}
          </div>
          <div className="t-stub"><span>Seats</span><b>{b.seats.join(' ')}</b></div>
        </motion.div>
      ))}
    </Page>
  );
}
