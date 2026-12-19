require('dotenv').config();
const mongoose = require('mongoose'), bcrypt = require('bcryptjs');
const User = require('../models/userModel'), Movie = require('../models/movieModel'), Theatre = require('../models/theatreModel'), Show = require('../models/showModel');
(async () => {
  await mongoose.connect(process.env.MONGO_URI);
  await Promise.all([User, Movie, Theatre, Show].map((m) => m.deleteMany({})));
  await User.create([
    { name: 'Admin', email: 'admin@imovies.dev', password: await bcrypt.hash('admin123', 10), role: 'admin' },
    { name: 'Demo User', email: 'demo@imovies.dev', password: await bcrypt.hash('demo123', 10) },
  ]);
  const movies = await Movie.insertMany([
    { title: 'Midnight Monsoon', genres: ['Thriller', 'Drama'], language: 'Hindi', duration: 142, releaseDate: '2026-11-28', cast: ['Aarav Mehta', 'Nisha Rao'], description: 'A night-shift taxi driver in Mumbai picks up a passenger who knows how the city floods before it happens.' },
    { title: 'The Last Projectionist', genres: ['Drama'], language: 'English', duration: 118, releaseDate: '2026-12-05', cast: ['Leo Hart', 'Mina Sato'], description: 'The final reel operator of a single-screen cinema has one weekend to save the building.' },
    { title: 'Neon Dhaba', genres: ['Comedy', 'Action'], language: 'Hindi', duration: 131, releaseDate: '2026-12-12', cast: ['Kabir Sethi', 'Tara Bose'], description: 'A highway dhaba owner and his chef niece fend off a very polite gang of food critics.' },
    { title: 'Orbit Seven', genres: ['Sci-Fi', 'Thriller'], language: 'English', duration: 154, releaseDate: '2026-12-18', cast: ['Ines Duarte', 'Omar Khan'], description: 'Seven strangers on a failing station discover the oxygen count was never the real problem.' },
    { title: 'Chai & Chaos', genres: ['Comedy', 'Romance'], language: 'Hindi', duration: 124, releaseDate: '2026-12-01', cast: ['Rhea Kapoor', 'Dev Malhotra'], description: 'Two rival tea-stall owners are forced to merge for a wedding season.' },
    { title: 'Paper Lanterns', genres: ['Animation', 'Family'], language: 'English', duration: 96, releaseDate: '2026-12-10', cast: ['Voices of Yuki Tan', 'Sam Okafor'], description: 'A girl follows a trail of floating lanterns to find where wishes go.' },
  ]);
  const theatres = await Theatre.insertMany(require('./delhiNoidaTheatres'));
  const shows = [];
  for (let d = 0; d < 4; d++) for (let mi = 0; mi < movies.length; mi++) {
    const m = movies[mi];
    for (const [i, h] of [[(mi + d) % 6, 11], [(mi + d + 2) % 6, 15], [6 + ((mi + d) % 4), 19], [6 + ((mi + d + 1) % 4), 22]]) {
      const t = new Date(); t.setDate(t.getDate() + d); t.setHours(h, 30, 0, 0);
      if (t > new Date()) shows.push({ movie: m._id, theatre: theatres[i]._id, startTime: t, price: i >= 6 ? 340 : 280 });
    }
  }
  await Show.insertMany(shows);
  console.log(`Seeded ${movies.length} movies, ${shows.length} shows. Admin: admin@imovies.dev / admin123`);
  process.exit(0);
})();
