const router = require('express').Router();
const bcrypt = require('bcryptjs'), jwt = require('jsonwebtoken');
const User = require('../models/userModel');
const { fetchUser } = require('../middlewares/fetchUser');
const { wrap, fail } = require('../utils/helpers');
const sign = (u) => ({
  token: jwt.sign({ id: u._id, role: u.role }, process.env.JWT_SECRET, { expiresIn: '7d' }),
  user: { id: u._id, name: u.name, email: u.email, role: u.role },
});
router.post('/register', wrap(async (req, res) => {
  const { name, email, password } = req.body;
  if (!name || !email || !password || password.length < 6) throw fail(400, 'Name, email and a password of 6+ characters are required');
  const u = await User.create({ name, email, password: await bcrypt.hash(password, 10) });
  res.status(201).json(sign(u));
}));
router.post('/login', wrap(async (req, res) => {
  const u = await User.findOne({ email: String(req.body.email || '').toLowerCase() });
  if (!u || !(await bcrypt.compare(req.body.password || '', u.password))) throw fail(401, 'Wrong email or password');
  res.json(sign(u));
}));
router.get('/me', fetchUser, wrap(async (req, res) => {
  const u = await User.findById(req.user.id).select('-password');
  if (!u) throw fail(404, 'User not found');
  res.json(u);
}));
module.exports = router;
