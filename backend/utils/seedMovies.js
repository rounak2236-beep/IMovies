require('dotenv').config();
const mongoose = require('mongoose');
const Movie = require('../models/movieModel');
const Theatre = require('../models/theatreModel');
const Show = require('../models/showModel');

const TRENDING_MOVIES = [
  {
    title: 'Pushpa 2: The Rule',
    genres: ['Action', 'Drama'],
    language: 'Hindi',
    duration: 200,
    releaseDate: '2026-12-05',
    cast: ['Allu Arjun', 'Rashmika Mandanna', 'Fahadh Faasil'],
    description: 'Pushpa Raj tightens his grip over the red sandalwood syndicate while facing off against his fiercest rivals across borders.',
  },
  {
    title: 'Stree 2',
    genres: ['Comedy', 'Thriller'],
    language: 'Hindi',
    duration: 147,
    releaseDate: '2026-11-22',
    cast: ['Shraddha Kapoor', 'Rajkummar Rao', 'Pankaj Tripathi'],
    description: 'Chanderi faces a brand-new supernatural menace, forcing the gang to reunite for laughs, chills, and chaotic folklore.',
  },
  {
    title: 'Chhaava',
    genres: ['Action', 'Drama'],
    language: 'Hindi',
    duration: 161,
    releaseDate: '2026-12-08',
    cast: ['Vicky Kaushal', 'Rashmika Mandanna', 'Akshaye Khanna'],
    description: 'A sweeping historical epic chronicling the courage, strategy, and legacy of Chhatrapati Sambhaji Maharaj.',
  },
  {
    title: 'Kalki 2898 AD',
    genres: ['Sci-Fi', 'Action'],
    language: 'Hindi',
    duration: 181,
    releaseDate: '2026-11-30',
    cast: ['Prabhas', 'Deepika Padukone', 'Amitabh Bachchan'],
    description: 'In a dystopian future city, a bounty hunter collides with an ancient prophecy that could reshape humanity.',
  },
  {
    title: 'Dune: Part Two',
    genres: ['Sci-Fi', 'Drama'],
    language: 'English',
    duration: 166,
    releaseDate: '2026-12-02',
    cast: ['Timothée Chalamet', 'Zendaya', 'Rebecca Ferguson'],
    description: 'Paul Atreides unites with Chani and the Fremen while seeking revenge against the conspirators who destroyed his family.',
  },
  {
    title: 'Interstellar',
    genres: ['Sci-Fi', 'Drama'],
    language: 'English',
    duration: 169,
    releaseDate: '2026-12-10',
    cast: ['Matthew McConaughey', 'Anne Hathaway', 'Jessica Chastain'],
    description: 'Back on the big screen: a team of explorers travels through a wormhole in space to secure humanity’s survival.',
  },
  {
    title: 'Deadpool & Wolverine',
    genres: ['Action', 'Comedy'],
    language: 'English',
    duration: 128,
    releaseDate: '2026-12-04',
    cast: ['Ryan Reynolds', 'Hugh Jackman', 'Emma Corrin'],
    description: 'Wade Wilson drags a reluctant Wolverine across the multiverse in a loud, chaotic mission to save his world.',
  },
  {
    title: 'Jawan',
    genres: ['Action', 'Thriller'],
    language: 'Hindi',
    duration: 169,
    releaseDate: '2026-11-26',
    cast: ['Shah Rukh Khan', 'Nayanthara', 'Vijay Sethupathi'],
    description: 'A man driven by a personal vendetta sets out to rectify society’s wrongs while keeping a promise made years ago.',
  },
  {
    title: 'Kantara: Chapter 1',
    genres: ['Action', 'Thriller'],
    language: 'Hindi',
    duration: 158,
    releaseDate: '2026-12-14',
    cast: ['Rishab Shetty', 'Sapthami Gowda', 'Jayaram'],
    description: 'An intense mythic prequel exploring the origins of the sacred forest folklore, power, and devotion.',
  },
  {
    title: 'Yeh Jawaani Hai Deewani',
    genres: ['Romance', 'Comedy'],
    language: 'Hindi',
    duration: 160,
    releaseDate: '2026-12-11',
    cast: ['Ranbir Kapoor', 'Deepika Padukone', 'Aditya Roy Kapur'],
    description: 'Crowd-favourite re-release in Delhi NCR: friendship, wanderlust, and love unfold from Manali to Udaipur.',
  },
  {
    title: 'Singham Again',
    genres: ['Action', 'Drama'],
    language: 'Hindi',
    duration: 144,
    releaseDate: '2026-12-06',
    cast: ['Ajay Devgn', 'Kareena Kapoor', 'Ranveer Singh'],
    description: 'Bajirao Singham leads an all-star task force on a high-stakes rescue mission inspired by timeless epics.',
  },
  {
    title: 'Inside Out 2',
    genres: ['Animation', 'Family'],
    language: 'English',
    duration: 96,
    releaseDate: '2026-12-03',
    cast: ['Amy Poehler', 'Maya Hawke', 'Kensington Tallman'],
    description: 'Teenage Riley faces a whirlwind inside Headquarters when Anxiety and new emotions move in unannounced.',
  },
];

(async () => {
  await mongoose.connect(process.env.MONGO_URI);
  const theatres = await Theatre.find();
  const delhi = theatres.filter((t) => t.city === 'Delhi');
  const noida = theatres.filter((t) => t.city === 'Noida');

  let addedMovies = 0;
  let addedShows = 0;
  const slots = [
    [10, 45, 250],
    [14, 15, 310],
    [18, 0, 380],
    [21, 30, 430],
  ];

  for (let mi = 0; mi < TRENDING_MOVIES.length; mi++) {
    const data = TRENDING_MOVIES[mi];
    let doc = await Movie.findOne({ title: data.title });
    if (!doc) {
      doc = await Movie.create(data);
      addedMovies++;
    }
    for (let d = 0; d < 4; d++) {
      const picks = [
        delhi[(mi + d) % delhi.length],
        delhi[(mi + d + 2) % delhi.length],
        noida[(mi + d) % noida.length],
        noida[(mi + d + 1) % noida.length],
      ].filter(Boolean);
      for (let si = 0; si < picks.length; si++) {
        const th = picks[si];
        const [h, min, base] = slots[si];
        const start = new Date();
        start.setDate(start.getDate() + d);
        start.setHours(h, min, 0, 0);
        if (start <= new Date()) continue;
        const exists = await Show.exists({ movie: doc._id, theatre: th._id, startTime: start });
        if (!exists) {
          await Show.create({
            movie: doc._id,
            theatre: th._id,
            startTime: start,
            price: th.name.includes("Director's Cut") ? 650 : base + (th.city === 'Noida' ? 20 : 0),
            bookedSeats: [],
          });
          addedShows++;
        }
      }
    }
  }

  console.log(`Added ${addedMovies} trending movies (total ${await Movie.countDocuments()}) and ${addedShows} shows (total ${await Show.countDocuments()}).`);
  process.exit(0);
})();
