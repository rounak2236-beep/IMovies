const router = require('express').Router();
const Favorite = require('../models/favoriteModel');
const { fetchUser } = require('../middlewares/fetchUser');
const { wrap } = require('../utils/helpers');
router.get('/', fetchUser, wrap(async (req, res) =>
  res.json((await Favorite.find({ user: req.user.id })).map((f) => String(f.movie)))));
router.post('/:movieId', fetchUser, wrap(async (req, res) => {
  const q = { user: req.user.id, movie: req.params.movieId };
  const gone = await Favorite.findOneAndDelete(q);
  if (!gone) await Favorite.create(q);
  res.json({ favorite: !gone });
}));
module.exports = router;
