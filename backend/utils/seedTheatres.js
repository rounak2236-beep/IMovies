require('dotenv').config();
const mongoose = require('mongoose');
const Movie = require('../models/movieModel');
const Theatre = require('../models/theatreModel');
const Show = require('../models/showModel');
const DELHI_NOIDA_THEATRES = require('./delhiNoidaTheatres');

(async () => {
  await mongoose.connect(process.env.MONGO_URI);

  // Give existing legacy theatres real Delhi addresses so existing bookings stay intact
  await Theatre.updateOne(
    { name: 'Regal Screen 1' },
    { $set: { city: 'Delhi', area: 'Connaught Place', address: 'Regal Building, Outer Circle, Connaught Place, New Delhi, Delhi 110001', lat: 28.6304, lng: 77.2177 } }
  );
  await Theatre.updateOne(
    { name: 'Starlight Premiere' },
    { $set: { city: 'Noida', area: 'Sector 18', address: 'Gardens Galleria Mall, Sector 38A, Sector 18, Noida, Uttar Pradesh 201301', lat: 28.5679, lng: 77.3264 } }
  );

  // Upsert all Delhi & Noida theatres non-destructively
  const theatreDocs = [];
  for (const t of DELHI_NOIDA_THEATRES) {
    const doc = await Theatre.findOneAndUpdate(
      { name: t.name },
      { $set: t },
      { upsert: true, new: true }
    );
    theatreDocs.push(doc);
  }

  // Ensure every movie has upcoming shows in both Delhi & Noida theatres
  const movies = await Movie.find();
  let addedShows = 0;
  const slots = [
    [11, 0, 260],
    [14, 45, 320],
    [18, 30, 390],
    [21, 45, 420],
  ];

  for (let d = 0; d < 4; d++) {
    for (let mi = 0; mi < movies.length; mi++) {
      const m = movies[mi];
      // Assign 2 Delhi + 2 Noida theatres rotating per movie so every movie plays in both cities
      const delhi = theatreDocs.filter((x) => x.city === 'Delhi');
      const noida = theatreDocs.filter((x) => x.city === 'Noida');
      const picks = [
        delhi[(mi + d) % delhi.length],
        delhi[(mi + d + 2) % delhi.length],
        noida[(mi + d) % noida.length],
        noida[(mi + d + 1) % noida.length],
      ];
      for (let si = 0; si < picks.length; si++) {
        const th = picks[si];
        const [h, min, basePrice] = slots[si];
        const t = new Date();
        t.setDate(t.getDate() + d);
        t.setHours(h, min, 0, 0);
        if (t <= new Date()) continue;
        const exists = await Show.exists({ movie: m._id, theatre: th._id, startTime: t });
        if (!exists) {
          await Show.create({
            movie: m._id,
            theatre: th._id,
            startTime: t,
            price: th.name.includes("Director's Cut") ? 650 : basePrice + (th.city === 'Noida' ? 20 : 0),
            bookedSeats: [],
          });
          addedShows++;
        }
      }
    }
  }

  const totalTheatres = await Theatre.countDocuments();
  const totalShows = await Show.countDocuments();
  console.log(`Done. Upserted ${theatreDocs.length} Delhi/Noida theatres (total ${totalTheatres}). Added ${addedShows} new shows (total ${totalShows}).`);
  process.exit(0);
})();
