const { Schema, model } = require('mongoose');
module.exports = model('Booking', new Schema({
  user: { type: Schema.Types.ObjectId, ref: 'User', required: true, index: true },
  show: { type: Schema.Types.ObjectId, ref: 'Show', required: true },
  seats: [String],
  amount: Number,
  paymentId: String,
  ticketCode: { type: String, unique: true, sparse: true, index: true },
  status: { type: String, enum: ['confirmed', 'cancelled'], default: 'confirmed' },
  verifiedAt: { type: Date, default: null },
  verifiedBy: { type: Schema.Types.ObjectId, ref: 'User', default: null },
}, { timestamps: true }));
