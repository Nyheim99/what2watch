# What2Watch

A web app for finding a movie to watch: browse 2000 popular movies, search and filter them, read about the cast,
write reviews and keep a list of favourites.

![Screenshot of What2Watch](frontend/public/docs.png)

## Background

What2Watch was project 2 in the course IT2810 Web Development at NTNU in autumn 2023, made by Team 45:
[William Bie](https://github.com/williambie) and [August Skarsfjord Nyheim](https://github.com/Nyheim99). The task was to build a web app that presents a large dataset, where the user can search, filter and
sort it and load the results page by page from a backend with a database. The course also asked for global state
management, tests at several levels, and a focus on accessibility and sustainability.

## Solution

The idea is to help someone who wants to watch a movie but can't decide what to pick. The app lists 2000 popular
movies from [TMDB](https://www.themoviedb.org/). You can search by title, filter by genre and sort by popularity,
user score or title, and the results load 20 at a time. Clicking a movie opens its details, cast and reviews, where
you can add a review or mark it as a favourite. The app has a light and a dark mode.

| Part | Technology |
|---|---|
| Frontend | React, TypeScript, Vite, Chakra UI, Apollo Client, Redux Toolkit |
| Backend | Node.js, Apollo Server (GraphQL), Mongoose |
| Database | MongoDB |
| Tests | Vitest, Testing Library, Playwright |

There is no login. The app acts as a single pre-made user, so all reviews and favourites belong to that user. We
chose this on purpose, since the app makes most sense as a logged-in user and could get real accounts later.

Chakra UI's components follow the WAI-ARIA guidelines, which helps with accessibility. To save energy, the app uses
dark mode by default, and movie details open in a modal from data that is already loaded instead of a new request.

More details are in [`frontend/README.md`](frontend/README.md) and [`backend/README.md`](backend/README.md).

## Running it

You need Docker and a free account at [themoviedb.org](https://www.themoviedb.org/), where you can find your API Read
Access Token under Settings, API.

1. Create a file named `.env` in the root of the repo:
   ```
   TMDB_READ_ACCESS_TOKEN=<your token>
   ```
2. Start the database, backend and frontend:
   ```sh
   docker compose up --build -d
   ```
3. Fetch the movies from TMDB into the database. This takes a minute or two:
   ```sh
   docker compose run --rm backend npm run seed
   ```
4. Open http://localhost:8080.

To work on the code, start only the database with `docker compose up -d mongo`, and run the backend and frontend with
Node.js 22:

```sh
cd backend
cp .env.example .env    # then add your token
npm install
npm run seed
npm start
```

```sh
cd frontend
npm install
npm run dev
```

The frontend then runs at http://localhost:5173 and talks to the backend at http://localhost:4000. Set
`VITE_API_URL` to use another backend.

## Tests

Run `npm test` in `backend` and `frontend` for the unit tests. The end-to-end tests run against the frontend at
http://localhost:5173 with a seeded database: run `npx playwright install` once, then `npx playwright test` in
`frontend`. GitHub Actions runs lint, the unit tests and the build on pushes to `main` and on pull requests.

This product uses the TMDB API but is not endorsed or certified by TMDB.
