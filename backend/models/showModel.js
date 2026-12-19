const { Schema, model } = require('mongoose');
const s = new Schema({
  movie: { type: Schema.Types.ObjectId, ref: 'Movie', required: true },
  theatre: { type: Schema.Types.ObjectId, ref: 'Theatre', required: true },
  startTime: { type: Date, required: true },
  price: { type: Number, required: true, min: 0 },
  bookedSeats: { type: [String], default: [] },
});
s.index({ movie: 1, startTime: 1 });
module.exports = model('Show', s);
