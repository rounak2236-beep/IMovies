require('dotenv').config();
const express = require('express'), cors = require('cors'), mongoose = require('mongoose');
const app = express();
app.use(cors({ origin: process.env.CLIENT_URL || '*' }));
app.use(express.json());
app.get('/api/health', (_, res) => res.json({ ok: true }));
[
  ['auth', 'authRoutes'],
  ['movies', 'movieRoutes'],
  ['theatres', 'theatreRoutes'],
  ['shows', 'showRoutes'],
  ['bookings', 'bookingRoutes'],
  ['reviews', 'reviewRoutes'],
  ['favorites', 'favoriteRoutes'],
  ['admin', 'adminRoutes'],
].forEach(([path, file]) => app.use('/api/' + path, require('./routes/' + file)));
app.use((req, res) => res.status(404).json({ error: 'Route not found' }));
app.use((err, req, res, next) => {
  if (err.name === 'ValidationError') err.status = 400;
  if (err.code === 11000) { err.status = 409; err.message = 'Already exists'; }
  if (err.name === 'CastError') { err.status = 400; err.message = 'Invalid id'; }
  if (!err.status) console.error(err);
  res.status(err.status || 500).json({ error: err.message || 'Server error' });
});
mongoose.connect(process.env.MONGO_URI)
  .then(() => app.listen(process.env.PORT || 5000, () => console.log('IMovies API running')))
  .catch((e) => { console.error('MongoDB connection failed:', e.message); process.exit(1); });
