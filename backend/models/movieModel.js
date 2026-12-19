const { Schema, model } = require('mongoose');
module.exports = model('Movie', new Schema({
  title: { type: String, required: true, trim: true },
  description: String, poster: String, trailer: String,
  genres: [String], language: String, cast: [String],
  duration: Number, releaseDate: Date,
}, { timestamps: true }));
