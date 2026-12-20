const crypto = require('crypto');

const ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';

function generateTicketCode() {
  const bytes = crypto.randomBytes(8);
  let out = '';
  for (let i = 0; i < 8; i++) out += ALPHABET[bytes[i] % ALPHABET.length];
  return `IMV-${out.slice(0, 4)}-${out.slice(4, 8)}`;
}

function signTicket(ticketCode, bookingId) {
  const secret = process.env.JWT_SECRET || 'imovies-fallback-secret';
  return crypto
    .createHmac('sha256', secret)
    .update(`${ticketCode}:${String(bookingId)}`)
    .digest('hex')
    .slice(0, 12)
    .toUpperCase();
}

function makeQrPayload(booking) {
  if (!booking?.ticketCode || !booking?._id) return null;
  const sig = signTicket(booking.ticketCode, booking._id);
  return `IMOVIES:${booking.ticketCode}:${sig}`;
}

function parseQrInput(raw) {
  const s = String(raw || '').trim();
  if (!s) return { kind: 'empty' };
  const m = /^IMOVIES:(IMV-[A-Z0-9]{4}-[A-Z0-9]{4}):([A-F0-9]{12})$/i.exec(s);
  if (m) {
    return {
      kind: 'qr',
      ticketCode: m[1].toUpperCase(),
      sig: m[2].toUpperCase(),
    };
  }
  const codeMatch = /^(IMV-[A-Z0-9]{4}-[A-Z0-9]{4})$/i.exec(s);
  if (codeMatch) {
    return {
      kind: 'code',
      ticketCode: codeMatch[1].toUpperCase(),
      sig: null,
    };
  }
  if (/^[a-f0-9]{24}$/i.test(s)) {
    return { kind: 'id', id: s };
  }
  return { kind: 'invalid' };
}

function safeEqualSig(expected, actual) {
  const a = Buffer.from(String(expected || ''), 'utf8');
  const b = Buffer.from(String(actual || ''), 'utf8');
  return a.length === b.length && crypto.timingSafeEqual(a, b);
}

async function ensureTicketCode(booking) {
  if (!booking.ticketCode) {
    booking.ticketCode = generateTicketCode();
    await booking.save();
  }
  return booking;
}

function attachQr(booking) {
  const obj = typeof booking.toObject === 'function' ? booking.toObject() : { ...booking };
  return {
    ...obj,
    qrPayload: makeQrPayload(obj),
  };
}

module.exports = {
  generateTicketCode,
  signTicket,
  makeQrPayload,
  parseQrInput,
  safeEqualSig,
  ensureTicketCode,
  attachQr,
};
