import { test } from 'vitest'
import { MongoMemoryServer } from 'mongodb-memory-server';
import mongoose from 'mongoose';
import { resolvers } from '../resolvers';
import User from "../../models/user.js";
import Review from "../../models/review.js";
import Movie from "../../models/movie.js";
import Genre from "../../models/genre.js";

let mongoServer

//Create a new in-memory database before each test is run
beforeAll(async () => {
  mongoServer = await MongoMemoryServer.create();
  const mongoUri = mongoServer.getUri();
  await mongoose.connect(mongoUri, { useNewUrlParser: true, useUnifiedTopology: true });
});

// Clear all test data after every test.
afterAll(async () => {
  await mongoose.disconnect()
  await mongoServer.stop()
})

test('addUser creates a new user', async () => {
  const username = 'testuser'
  const result = await resolvers.Mutation.addUser(null, { username })
  expect(result.username).toBe(username)

  const savedUser = await User.findOne({ username })
  expect(savedUser).not.toBeNull()
  expect(savedUser.username).toBe(username)
})

test('addReview creates a new review', async () => {
  const reviewData = {
    content: 'Great movie!',
    rating: 5,
    timestamp: Date.now(),
    movieid: 1,
    userid: 1
  }
  const result = await resolvers.Mutation.addReview(null, reviewData)
  expect(result.content).toBe(reviewData.content)
  expect(result.rating).toBe(reviewData.rating)

  const savedReview = await Review.findOne({ id: result.id })
  expect(savedReview).not.toBeNull()
  expect(savedReview.content).toBe(reviewData.content)
  expect(savedReview.rating).toBe(reviewData.rating)
})

test('movies returns the movies that match the search term', async () => {
  await new Movie({ title: 'Test Movie 1' }).save()
  await new Movie({ title: 'Test Movie 2' }).save()

  const result = await resolvers.Query.movies(null, { searchTerm: '1' })
  expect(result.movies).toHaveLength(1)
  expect(result.movies[0].title).toBe('Test Movie 1')
})

test('favouriteMovies returns the favourite movies', async () => {
  const favouriteMovie = new Movie({ title: 'Favourite Movie', favourite: true })
  await favouriteMovie.save()
  const nonFavouriteMovie = new Movie({ title: 'Non-Favourite Movie', favourite: false })
  await nonFavouriteMovie.save()

  const result = await resolvers.Query.favouriteMovies()
  expect(result).toHaveLength(1)
  expect(result[0].title).toBe('Favourite Movie')
})

test('toggleFavourite toggles the favourite field of a movie', async () => {
  const movie = new Movie({ title: 'Test Movie', favourite: false, id: 123 })
  await movie.save()

  await resolvers.Mutation.toggleFavourite(null, { movieid: movie.id })

  const updatedMovie = await Movie.findOne({ id: movie.id })
  expect(updatedMovie.title).toBe('Test Movie')
  expect(updatedMovie.favourite).toBe(true)
})

test('genres returns all genres', async () => {
  const genre1 = new Genre({ name: 'Genre 1', id: 1 })
  await genre1.save()
  const genre2 = new Genre({ name: 'Genre 2', id: 2 })
  await genre2.save()

  const result = await resolvers.Query.genres()
  expect(result).toHaveLength(2)
  expect(result).toEqual(expect.arrayContaining([
    expect.objectContaining({ name: 'Genre 1', id: 1 }),
    expect.objectContaining({ name: 'Genre 2', id: 2 })
  ]))
})
test('movies treats the search term as plain text', async () => {
  await new Movie({ title: 'Mission (Impossible)' }).save()
  await new Movie({ title: 'Mission Impossible' }).save()

  const result = await resolvers.Query.movies(null, { searchTerm: '(Impossible)' })
  expect(result.movies.map((movie) => movie.title)).toEqual(['Mission (Impossible)'])
})

test('movies refuses a limit above 100 and unknown sort fields', async () => {
  await expect(resolvers.Query.movies(null, { limit: 101 })).rejects.toThrow('limit')
  await expect(resolvers.Query.movies(null, { sortField: 'overview' })).rejects.toThrow('sortField')
})

test('addReview refuses ratings outside 1 to 5 and empty content', async () => {
  const review = { content: 'Fine', rating: 3, timestamp: '1', movieid: 1, userid: 1 }
  await expect(resolvers.Mutation.addReview(null, { ...review, rating: 6 })).rejects.toThrow('rating')
  await expect(resolvers.Mutation.addReview(null, { ...review, content: '  ' })).rejects.toThrow('content')
})

test('checkFavourite returns false for an unknown movie', async () => {
  expect(await resolvers.Query.checkFavourite(null, { movieid: 999999 })).toBe(false)
})

test('movies accepts null for its optional arguments', async () => {
  const result = await resolvers.Query.movies(null, { limit: null, offset: null, sortField: null, sortOrder: null })
  expect(result.moviesCount).toBeGreaterThan(0)
})
