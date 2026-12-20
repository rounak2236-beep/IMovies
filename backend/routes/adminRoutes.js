const router = require('express').Router();
const Movie = require('../models/movieModel'),
  Theatre = require('../models/theatreModel'),
  Show = require('../models/showModel'),
  Booking = require('../models/bookingModel'),
  User = require('../models/userModel'),
  Review = require('../models/reviewModel');
const { fetchUser, adminOnly } = require('../middlewares/fetchUser');
const { wrap, fail } = require('../utils/helpers');
const { parseQrInput, signTicket, safeEqualSig, ensureTicketCode, attachQr } = require('../utils/ticketQr');

router.use(fetchUser, adminOnly);

// Overview stats & revenue breakdown
router.get('/stats', wrap(async (req, res) => {
  const [movies, theatres, shows, users, reviews, bookings, cancelledBookings, verifiedBookings, revAgg, byMovie] = await Promise.all([
    Movie.countDocuments(),
    Theatre.countDocuments(),
    Show.countDocuments(),
    User.countDocuments(),
    Review.countDocuments(),
    Booking.countDocuments({ status: 'confirmed' }),
    Booking.countDocuments({ status: 'cancelled' }),
    Booking.countDocuments({ status: 'confirmed', verifiedAt: { $ne: null } }),
    Booking.aggregate([
      { $match: { status: 'confirmed' } },
      { $group: { _id: null, total: { $sum: '$amount' }, tickets: { $sum: { $size: '$seats' } } } },
    ]),
    Booking.aggregate([
      { $match: { status: 'confirmed' } },
      { $lookup: { from: 'shows', localField: 'show', foreignField: '_id', as: 'showDoc' } },
      { $unwind: '$showDoc' },
      { $lookup: { from: 'movies', localField: 'showDoc.movie', foreignField: '_id', as: 'movieDoc' } },
      { $unwind: '$movieDoc' },
      {
        $group: {
          _id: '$movieDoc._id',
          title: { $first: '$movieDoc.title' },
          bookings: { $sum: 1 },
          tickets: { $sum: { $size: '$seats' } },
          revenue: { $sum: '$amount' },
        },
      },
      { $sort: { revenue: -1 } },
    ]),
  ]);
  res.json({
    movies,
    theatres,
    shows,
    users,
    reviews,
    bookings,
    cancelledBookings,
    verifiedBookings,
    tickets: revAgg[0]?.tickets || 0,
    revenue: revAgg[0]?.total || 0,
    revenueByMovie: byMovie,
  });
}));

// Movies CRUD
router.get('/movies', wrap(async (req, res) => res.json(await Movie.find().sort('-createdAt'))));
router.post('/movies', wrap(async (req, res) => res.status(201).json(await Movie.create(req.body))));
router.put('/movies/:id', wrap(async (req, res) => {
  const m = await Movie.findByIdAndUpdate(req.params.id, req.body, { new: true, runValidators: true });
  if (!m) throw fail(404, 'Movie not found');
  res.json(m);
}));
router.delete('/movies/:id', wrap(async (req, res) => {
  const m = await Movie.findByIdAndDelete(req.params.id);
  if (!m) throw fail(404, 'Movie not found');
  await Show.deleteMany({ movie: req.params.id });
  res.json({ ok: true });
}));

// Theatres CRUD
router.get('/theatres', wrap(async (req, res) => res.json(await Theatre.find().sort('name'))));
router.post('/theatres', wrap(async (req, res) => res.status(201).json(await Theatre.create(req.body))));
router.put('/theatres/:id', wrap(async (req, res) => {
  const t = await Theatre.findByIdAndUpdate(req.params.id, req.body, { new: true, runValidators: true });
  if (!t) throw fail(404, 'Theatre not found');
  res.json(t);
}));
router.delete('/theatres/:id', wrap(async (req, res) => {
  const activeShows = await Show.countDocuments({ theatre: req.params.id, bookedSeats: { $exists: true, $not: { $size: 0 } } });
  if (activeShows) throw fail(400, 'Cannot delete theatre with booked seats on existing shows');
  const t = await Theatre.findByIdAndDelete(req.params.id);
  if (!t) throw fail(404, 'Theatre not found');
  await Show.deleteMany({ theatre: req.params.id });
  res.json({ ok: true });
}));

// Shows CRUD & seat occupancy
router.get('/shows', wrap(async (req, res) => {
  const shows = await Show.find().sort('startTime').populate('movie theatre');
  res.json(shows);
}));
router.post('/shows', wrap(async (req, res) => {
  const s = await Show.create({ ...req.body, bookedSeats: [] });
  res.status(201).json(await Show.findById(s._id).populate('movie theatre'));
}));
router.put('/shows/:id', wrap(async (req, res) => {
  const { startTime, price } = req.body;
  const s = await Show.findByIdAndUpdate(req.params.id, { startTime, price }, { new: true, runValidators: true }).populate('movie theatre');
  if (!s) throw fail(404, 'Show not found');
  res.json(s);
}));
router.delete('/shows/:id', wrap(async (req, res) => {
  const s = await Show.findById(req.params.id);
  if (!s) throw fail(404, 'Show not found');
  if (s.bookedSeats?.length) throw fail(400, 'Cannot delete a show that already has booked seats');
  await s.deleteOne();
  res.json({ ok: true });
}));

// Bookings & Payments
router.get('/bookings', wrap(async (req, res) => {
  const f = {};
  if (req.query.status === 'confirmed' || req.query.status === 'cancelled') f.status = req.query.status;
  const list = await Booking.find(f)
    .sort('-createdAt')
    .populate('user', 'name email role')
    .populate('verifiedBy', 'name email')
    .populate({ path: 'show', populate: ['movie', 'theatre'] });
  for (const b of list) await ensureTicketCode(b);
  res.json(list.map(attachQr));
}));

// QR / Ticket code verification & gate check-in
router.post('/verify', wrap(async (req, res) => {
  const raw = req.body.code || req.body.qrPayload || '';
  const checkIn = !!req.body.checkIn;
  const parsed = parseQrInput(raw);
  if (parsed.kind === 'empty') throw fail(400, 'Enter a ticket code or scan a QR code');
  if (parsed.kind === 'invalid') {
    return res.status(400).json({ state: 'invalid', message: 'Invalid QR code or ticket code format' });
  }

  let b = null;
  if (parsed.kind === 'id') {
    b = await Booking.findById(parsed.id)
      .populate('user', 'name email role')
      .populate('verifiedBy', 'name email')
      .populate({ path: 'show', populate: ['movie', 'theatre'] });
  } else {
    b = await Booking.findOne({ ticketCode: parsed.ticketCode })
      .populate('user', 'name email role')
      .populate('verifiedBy', 'name email')
      .populate({ path: 'show', populate: ['movie', 'theatre'] });
  }

  if (!b) {
    return res.status(404).json({ state: 'not_found', message: 'No booking found for this ticket code' });
  }
  await ensureTicketCode(b);

  if (parsed.kind === 'qr') {
    const expected = signTicket(b.ticketCode, b._id);
    if (!safeEqualSig(expected, parsed.sig)) {
      return res.status(400).json({
        state: 'tampered',
        message: 'QR signature mismatch — this ticket code may be tampered or forged',
      });
    }
  }

  if (b.status === 'cancelled') {
    return res.json({
      state: 'cancelled',
      message: 'This booking was cancelled and cannot be used for entry',
      booking: attachQr(b),
    });
  }

  if (b.verifiedAt) {
    return res.json({
      state: 'already_verified',
      message: 'This ticket has already been checked in',
      booking: attachQr(b),
    });
  }

  if (!checkIn) {
    return res.json({
      state: 'valid',
      message: 'Valid confirmed ticket — ready for check-in',
      booking: attachQr(b),
    });
  }

  // Atomic check-in guard so two gate scanners cannot admit the same ticket twice
  const updated = await Booking.findOneAndUpdate(
    { _id: b._id, status: 'confirmed', verifiedAt: null },
    { $set: { verifiedAt: new Date(), verifiedBy: req.user.id } },
    { new: true }
  )
    .populate('user', 'name email role')
    .populate('verifiedBy', 'name email')
    .populate({ path: 'show', populate: ['movie', 'theatre'] });

  if (!updated) {
    const fresh = await Booking.findById(b._id)
      .populate('user', 'name email role')
      .populate('verifiedBy', 'name email')
      .populate({ path: 'show', populate: ['movie', 'theatre'] });
    return res.json({
      state: 'already_verified',
      message: 'This ticket was just checked in by another scanner',
      booking: attachQr(fresh),
    });
  }

  res.json({
    state: 'checked_in',
    message: 'Ticket verified and checked in — welcome to the show!',
    booking: attachQr(updated),
  });
}));

router.patch('/bookings/:id/cancel', wrap(async (req, res) => {
  const b = await Booking.findById(req.params.id).populate('show');
  if (!b) throw fail(404, 'Booking not found');
  if (b.status === 'cancelled') throw fail(400, 'Booking is already cancelled');
  b.status = 'cancelled';
  await b.save();
  if (b.show) await Show.updateOne({ _id: b.show._id }, { $pull: { bookedSeats: { $in: b.seats } } });
  const refreshed = await Booking.findById(b._id)
    .populate('user', 'name email role')
    .populate('verifiedBy', 'name email')
    .populate({ path: 'show', populate: ['movie', 'theatre'] });
  res.json(attachQr(refreshed));
}));

// Users management
router.get('/users', wrap(async (req, res) => {
  const [users, counts] = await Promise.all([
    User.find().select('-password').sort('-createdAt').lean(),
    Booking.aggregate([{ $group: { _id: '$user', bookings: { $sum: 1 }, spent: { $sum: { $cond: [{ $eq: ['$status', 'confirmed'] }, '$amount', 0] } } } }]),
  ]);
  const map = Object.fromEntries(counts.map((c) => [String(c._id), c]));
  res.json(users.map((u) => ({ ...u, bookings: map[String(u._id)]?.bookings || 0, spent: map[String(u._id)]?.spent || 0 })));
}));
router.patch('/users/:id/role', wrap(async (req, res) => {
  const { role } = req.body;
  if (!['user', 'admin'].includes(role)) throw fail(400, 'Role must be user or admin');
  if (String(req.params.id) === String(req.user.id) && role !== 'admin') throw fail(400, 'You cannot remove your own admin role');
  const u = await User.findByIdAndUpdate(req.params.id, { role }, { new: true }).select('-password');
  if (!u) throw fail(404, 'User not found');
  res.json(u);
}));

// Review moderation
router.get('/reviews', wrap(async (req, res) => {
  res.json(await Review.find().sort('-createdAt').populate('user', 'name email').populate('movie', 'title'));
}));
router.delete('/reviews/:id', wrap(async (req, res) => {
  const r = await Review.findByIdAndDelete(req.params.id);
  if (!r) throw fail(404, 'Review not found');
  res.json({ ok: true });
}));

module.exports = router;
