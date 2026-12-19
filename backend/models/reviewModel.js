const { Schema, model } = require('mongoose');
const s = new Schema({
  user: { type: Schema.Types.ObjectId, ref: 'User', required: true },
  movie: { type: Schema.Types.ObjectId, ref: 'Movie', required: true },
  rating: { type: Number, min: 1, max: 5, required: true },
  comment: { type: String, maxlength: 500 },
}, { timestamps: true });
s.index({ user: 1, movie: 1 }, { unique: true });
module.exports = model('Review', s);
