import Movie from "../models/movie.js";
import Genre from "../models/genre.js";
import User from "../models/user.js";
import Review from "../models/review.js";
import { GraphQLError } from "graphql";

const MAX_LIMIT = 100;
const SORT_FIELDS = ["popularity", "vote_average", "title"];

const badInput = (message) =>
  new GraphQLError(message, { extensions: { code: "BAD_USER_INPUT" } });

// The search term is plain text, so characters like "(" must not be read as regex syntax
const titleMatching = (searchTerm) => ({
  title: { $regex: searchTerm.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"), $options: "i" },
});

export const resolvers = {
  Movie: {
    // This resolver is called when the Movie type is queried for the field "genres" and "reviews"
    genres: async (parent) => {
      const genreIds = parent.genre_ids;
      const genres = await Genre.find({ id: { $in: genreIds } });
      return genres;
    },
    reviews: async (parent) => {
      return await Review.find({ movieid: parent.id });
    },
  },
  Genre: {
    // This resolver is called when the Genre type is queried for the field "movies"
    moviesInGenreCount: async (parent) => {
      return await Movie.countDocuments({ genre_ids: parent.id });
    },
  },
  Query: {
    // Query resolvers are called when the query is executed for the field in question
    // genre is a single genre object, genres is an array of genre objects
    genre: async (_, args) => {
      return await Genre.findOne({ name: args.name });
    },
    genres: async () => {
      return await Genre.find({});
    },
    // movie is a single movie object
    movie: async (_, args) => {
      const movie = await Movie.findOne({ id: args.id });
      return movie;
    },
    // movies is an array of movie objects, moviesCount is the total number of movies matching the query (without limit and offset)
    movies: async (
      _,
      { limit, offset, sortField, sortOrder, genre, searchTerm }
    ) => {
      if (limit !== undefined && (limit < 1 || limit > MAX_LIMIT)) {
        throw badInput(`limit must be between 1 and ${MAX_LIMIT}`);
      }
      if (offset !== undefined && offset < 0) {
        throw badInput("offset cannot be negative");
      }
      if (sortField !== undefined && !SORT_FIELDS.includes(sortField)) {
        throw badInput(`sortField must be one of ${SORT_FIELDS.join(", ")}`);
      }
      if (sortOrder !== undefined && sortOrder !== 1 && sortOrder !== -1) {
        throw badInput("sortOrder must be 1 or -1");
      }

      let query = {};
      if (searchTerm) {
        query = titleMatching(searchTerm);
      }
      if (genre) {
        const genreDoc = await Genre.findOne({ name: genre });
        if (genreDoc) {
          query.genre_ids = genreDoc.id;
        }
      }
      const movies = await Movie.find(query)
        .sort({ [sortField]: sortOrder })
        .limit(limit ?? MAX_LIMIT)
        .skip(offset);
      const moviesCount = await Movie.countDocuments(query);
      return { movies, moviesCount };
    },
    // genreCounts is an array of objects with the fields "count", "id" and "name" (e.g. [{count: 10, id: 28, name: "Action"}])
    genreCounts: async (_, { searchTerm }) => {
      let matchStage = {};
      if (searchTerm) {
        matchStage = titleMatching(searchTerm);
      }

      const genreCounts = await Movie.aggregate([
        { $match: matchStage },
        { $unwind: "$genre_ids" },
        { $group: { _id: "$genre_ids", count: { $sum: 1 } } },
        { $sort: { count: -1 } },
        {
          $lookup: {
            from: "genres",
            localField: "_id",
            foreignField: "id",
            as: "genre_info",
          },
        },
        { $unwind: "$genre_info" },
        { $project: { count: 1, id: "$_id", name: "$genre_info.name" } },
      ]);

      return genreCounts.map((gc) => ({
        count: gc.count,
        id: gc.id,
        name: gc.name,
      }));
    },
    // favouriteMovies is an array of movie objects
    favouriteMovies: async () => {
      const favouriteMovies = await Movie.find({ favourite: true });
      return favouriteMovies;
    },
    // moviesCount is the total number of movies in the database
    moviesCount: async () => {
      return await Movie.countDocuments({});
    },
    // user is a single user object
    user: async (_, args) => {
      const user = await User.findOne({ id: args.id });
      return user;
    },
    // reviews is an array of review objects
    reviews: async (_, args) => {
      return await Review.find({ movieid: args.movieid });
    },
    // checkFavourite is a boolean value indicating whether the movie is a favourite
    checkFavourite: async (_, args) => {
      const movie = await Movie.findOne({ id: args.movieid });
      return movie?.favourite ?? false;
    },
  },
  Mutation: {
    // Mutation resolvers are called when the mutation is executed for the field in question (e.g. "addMovie")
    addUser: async (_, args) => {
      const maxId = await User.findOne()
        .sort({ id: -1 })
        .limit(1)
        .then((user) => (user ? user.id : 0));
      const user = new User({
        username: args.username,
        id: maxId + 1,
      });
      return user.save();
    },
    addReview: async (_, args) => {
      if (!Number.isInteger(args.rating) || args.rating < 1 || args.rating > 5) {
        throw badInput("rating must be between 1 and 5");
      }
      if (!args.content.trim()) {
        throw badInput("content cannot be empty");
      }
      const maxId = await Review.findOne()
        .sort({ id: -1 })
        .limit(1)
        .then((review) => (review ? review.id : 0));
      const review = new Review({
        id: maxId + 1,
        content: args.content,
        rating: args.rating,
        timestamp: args.timestamp,
        movieid: args.movieid,
        userid: args.userid,
      });

      const res = await review.save();

      return {
        id: res.id,
        ...res._doc,
      };
    },
    deleteReview: async (_, args) => {
      const wasDeleted = (await Review.deleteOne({ id: args.id })).deletedCount;
      return wasDeleted;
    },
    toggleFavourite: async (_, args) => {
      const movie = await Movie.findOne({ id: args.movieid });
      if (!movie) {
        throw new Error(`Movie with id ${args.movieid} not found`);
      }
      movie.favourite = !movie.favourite;
      await movie.save();

      const favouriteMovies = await Movie.find({ favourite: true });
      return favouriteMovies;
    },
  },
};
