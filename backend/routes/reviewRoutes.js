const router = require('express').Router();
const Review = require('../models/reviewModel');
const { fetchUser } = require('../middlewares/fetchUser');
const { wrap, fail } = require('../utils/helpers');
router.get('/movie/:id', wrap(async (req, res) =>
  res.json(await Review.find({ movie: req.params.id }).sort('-createdAt').populate('user', 'name'))));
router.post('/movie/:id', fetchUser, wrap(async (req, res) => {
  const rating = +req.body.rating;
  if (!(rating >= 1 && rating <= 5)) throw fail(400, 'Rating must be 1 to 5');
  const r = await Review.findOneAndUpdate({ user: req.user.id, movie: req.params.id },
    { rating, comment: req.body.comment }, { upsert: true, new: true, runValidators: true, setDefaultsOnInsert: true });
  res.status(201).json(r);
}));
module.exports = router;
