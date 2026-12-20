const router = require('express').Router();
const Show = require('../models/showModel'), Theatre = require('../models/theatreModel'), Booking = require('../models/bookingModel');
const { fetchUser } = require('../middlewares/fetchUser');
const { charge } = require('../utils/payment');
const { wrap, fail } = require('../utils/helpers');
const { generateTicketCode, ensureTicketCode, attachQr } = require('../utils/ticketQr');

router.post('/', fetchUser, wrap(async (req, res) => {
  const { showId, payment = {} } = req.body;
  const seats = [...new Set(req.body.seats || [])];
  if (!seats.length || seats.length > 8) throw fail(400, 'Choose between 1 and 8 seats');
  const show = await Show.findById(showId);
  if (!show) throw fail(404, 'Show not found');
  if (show.startTime < new Date()) throw fail(400, 'This show has already started');
  const t = await Theatre.findById(show.theatre);
  for (const seat of seats) {
    const m = /^([A-Z])(\d{1,2})$/.exec(seat);
    if (!m || m[1].charCodeAt(0) - 65 >= t.rows || +m[2] < 1 || +m[2] > t.cols) throw fail(400, `Seat ${seat} does not exist`);
  }
  // Atomic claim: succeeds only if none of the seats are already booked, so two people can never get the same seat.
  const claim = await Show.updateOne({ _id: show._id, bookedSeats: { $nin: seats } }, { $push: { bookedSeats: { $each: seats } } });
  if (!claim.modifiedCount) throw fail(409, 'Someone just booked one of those seats. Pick different seats.');
  const amount = seats.length * show.price;
  const pay = await charge({ method: payment.method, amount, simulateFail: payment.simulateFail });
  if (!pay.ok) {
    await Show.updateOne({ _id: show._id }, { $pull: { bookedSeats: { $in: seats } } });
    throw fail(402, pay.reason);
  }
  try {
    const b = await Booking.create({
      user: req.user.id,
      show: show._id,
      seats,
      amount,
      paymentId: pay.id,
      ticketCode: generateTicketCode(),
    });
    res.status(201).json(attachQr(b));
  } catch (e) {
    await Show.updateOne({ _id: show._id }, { $pull: { bookedSeats: { $in: seats } } });
    throw e;
  }
}));

router.get('/mine', fetchUser, wrap(async (req, res) => {
  const list = await Booking.find({ user: req.user.id })
    .sort('-createdAt')
    .populate({ path: 'show', populate: ['movie', 'theatre'] });
  for (const b of list) await ensureTicketCode(b);
  res.json(list.map(attachQr));
}));

router.patch('/:id/cancel', fetchUser, wrap(async (req, res) => {
  const b = await Booking.findOne({ _id: req.params.id, user: req.user.id }).populate('show');
  if (!b) throw fail(404, 'Booking not found');
  if (b.status === 'cancelled') throw fail(400, 'Already cancelled');
  if (b.verifiedAt) throw fail(400, 'This ticket has already been checked in at the theatre');
  if (b.show.startTime - Date.now() < 2 * 3600 * 1000) throw fail(400, 'Bookings can be cancelled up to 2 hours before the show');
  b.status = 'cancelled'; await b.save();
  await Show.updateOne({ _id: b.show._id }, { $pull: { bookedSeats: { $in: b.seats } } });
  res.json(attachQr(b));
}));
module.exports = router;
