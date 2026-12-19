const { Schema, model } = require('mongoose');
module.exports = model('Theatre', new Schema({
  name: { type: String, required: true },
  city: String,
  area: String,
  address: String,
  lat: Number,
  lng: Number,
  rows: { type: Number, default: 8, min: 1, max: 26 },
  cols: { type: Number, default: 12, min: 1, max: 30 },
}));
