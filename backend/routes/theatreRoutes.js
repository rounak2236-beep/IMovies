const router = require('express').Router();
const Theatre = require('../models/theatreModel');
const { wrap } = require('../utils/helpers');
router.get('/', wrap(async (req, res) => res.json(await Theatre.find())));
module.exports = router;
