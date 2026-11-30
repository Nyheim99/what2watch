import mongoose from "mongoose";
import dotenv from "dotenv";
import Movie from "./models/movie.js";
import Genre from "./models/genre.js";
import User from "./models/user.js";

dotenv.config();

const MOVIE_COUNT = 2000;
const CAST_SIZE = 10;
const PARALLEL_REQUESTS = 10;
const TMDB_API = "https://api.themoviedb.org/3";

const token = process.env.TMDB_READ_ACCESS_TOKEN;
if (!token) {
  console.error("Set TMDB_READ_ACCESS_TOKEN to your API Read Access Token from themoviedb.org");
  process.exit(1);
}

const tmdb = async (path) => {
  const response = await fetch(`${TMDB_API}${path}`, {
    headers: { Authorization: `Bearer ${token}` },
  });
  if (!response.ok) {
    throw new Error(`TMDB answered ${response.status} for ${path}`);
  }
  return response.json();
};

const inBatches = async (items, work) => {
  const results = [];
  for (let i = 0; i < items.length; i += PARALLEL_REQUESTS) {
    results.push(...(await Promise.all(items.slice(i, i + PARALLEL_REQUESTS).map(work))));
  }
  return results;
};

// The popular list shifts while it is paged through, so the same movie can show up on two pages
const fetchPopularMovies = async () => {
  const movies = new Map();
  for (let page = 1; movies.size < MOVIE_COUNT && page <= 500; page++) {
    const { results } = await tmdb(`/movie/popular?page=${page}`);
    for (const movie of results) {
      movies.set(movie.id, movie);
    }
  }
  return [...movies.values()].slice(0, MOVIE_COUNT);
};

await mongoose.connect(process.env.CONNECTION_STRING);

const { genres } = await tmdb("/genre/movie/list");
console.log(`Fetched ${genres.length} genres`);

const popular = await fetchPopularMovies();
console.log(`Fetched ${popular.length} movies, fetching their cast`);

const movies = await inBatches(popular, async (movie) => {
  const { cast } = await tmdb(`/movie/${movie.id}/credits`);
  return {
    ...movie,
    cast: cast
      .slice(0, CAST_SIZE)
      .map(({ name, character, profile_path }) => ({ name, character, profile_path })),
  };
});

await Genre.deleteMany({});
await Genre.insertMany(genres);
await Movie.deleteMany({});
await Movie.insertMany(movies);
await User.updateOne({ id: 1 }, { username: "Guest" }, { upsert: true });

console.log(`Saved ${genres.length} genres and ${movies.length} movies`);
await mongoose.disconnect();
