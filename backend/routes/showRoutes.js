const router = require('express').Router();
const Show = require('../models/showModel');
const { wrap, fail } = require('../utils/helpers');
router.get('/', wrap(async (req, res) => {
  const f = { startTime: { $gte: new Date() } };
  if (req.query.movie) f.movie = req.query.movie;
  res.json(await Show.find(f).sort('startTime').populate('theatre'));
}));
router.get('/:id', wrap(async (req, res) => {
  const s = await Show.findById(req.params.id).populate('movie theatre');
  if (!s) throw fail(404, 'Show not found');
  res.json(s);
}));
module.exports = router;
