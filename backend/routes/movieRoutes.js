const router = require('express').Router();
const Movie = require('../models/movieModel'), Review = require('../models/reviewModel');
const { wrap, fail, esc } = require('../utils/helpers');
router.get('/', wrap(async (req, res) => {
  const f = {};
  if (req.query.q) f.title = new RegExp(esc(req.query.q), 'i');
  if (req.query.genre) f.genres = req.query.genre;
  res.json(await Movie.find(f).sort({ releaseDate: -1 }));
}));
router.get('/:id', wrap(async (req, res) => {
  const m = await Movie.findById(req.params.id).lean();
  if (!m) throw fail(404, 'Movie not found');
  const [agg] = await Review.aggregate([{ $match: { movie: m._id } }, { $group: { _id: null, avg: { $avg: '$rating' }, count: { $sum: 1 } } }]);
  res.json({ ...m, avgRating: agg ? +agg.avg.toFixed(1) : null, reviewCount: agg?.count || 0 });
}));
module.exports = router;
