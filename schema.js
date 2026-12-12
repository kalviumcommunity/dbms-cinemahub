/* Schema and seed data for the CinemaHub main database. Plain SQL, shown to students in "Look inside". */
window.CINE_SCHEMA = `
PRAGMA foreign_keys = ON;
CREATE TABLE movies (
  id       INTEGER PRIMARY KEY,
  title    TEXT NOT NULL,
  genre    TEXT NOT NULL,
  language TEXT NOT NULL,
  minutes  INTEGER NOT NULL CHECK (minutes > 0)
);
CREATE TABLE theatres (
  id   INTEGER PRIMARY KEY,
  name TEXT NOT NULL UNIQUE,
  city TEXT NOT NULL
);
CREATE TABLE shows (
  id         INTEGER PRIMARY KEY,
  movie_id   INTEGER NOT NULL REFERENCES movies (id),
  theatre_id INTEGER NOT NULL REFERENCES theatres (id),
  starts_at  TEXT NOT NULL,
  price      INTEGER NOT NULL CHECK (price > 0)
);
CREATE TABLE customers (
  id     INTEGER PRIMARY KEY,
  name   TEXT NOT NULL,
  wallet INTEGER NOT NULL CHECK (wallet >= 0)
);
CREATE TABLE bookings (
  id          INTEGER PRIMARY KEY,
  customer_id INTEGER NOT NULL REFERENCES customers (id),
  show_id     INTEGER NOT NULL REFERENCES shows (id),
  seat        TEXT NOT NULL,
  price_paid  INTEGER NOT NULL,
  UNIQUE (show_id, seat)
);
`;
window.CINE_SEED = `
INSERT INTO movies (id, title, genre, language, minutes) VALUES
 (1, '12th Fail', 'Drama', 'Hindi', 147),
 (2, 'Challengers', 'Sports', 'English', 131),
 (3, 'Stree 2', 'Comedy', 'Hindi', 147),
 (4, 'Mission: Impossible - The Final Reckoning', 'Thriller', 'English', 169),
 (5, 'Tourist Family', 'Family', 'Tamil', 128),
 (6, 'Maharaja', 'Thriller', 'Tamil', 141);
INSERT INTO theatres (id, name, city) VALUES
 (1, 'Starlight Cinema', 'Bengaluru'),
 (2, 'Orion Multiplex', 'Chennai'),
 (3, 'Lotus Talkies', 'Pune');
INSERT INTO shows (id, movie_id, theatre_id, starts_at, price) VALUES
 (1, 1, 1, '2026-01-10 18:30', 220),
 (2, 1, 2, '2026-01-10 21:00', 200),
 (3, 2, 1, '2026-01-10 19:00', 180),
 (4, 2, 3, '2026-01-11 16:00', 150),
 (5, 3, 2, '2026-01-10 20:15', 160),
 (6, 3, 3, '2026-01-11 18:00', 140),
 (7, 4, 1, '2026-01-10 22:00', 250),
 (8, 4, 2, '2026-01-11 19:30', 240),
 (9, 5, 3, '2026-01-11 11:00', 120),
 (10, 5, 2, '2026-01-11 14:00', 130),
 (11, 6, 2, '2026-01-10 18:00', 210),
 (12, 6, 1, '2026-01-11 21:30', 200);
INSERT INTO customers (id, name, wallet) VALUES
 (1, 'You', 500),
 (2, 'Asha', 900),
 (3, 'Ravi', 900),
 (4, 'Meera', 900);
INSERT INTO bookings (customer_id, show_id, seat, price_paid) VALUES
 (2, 1, 'A1', 220), (2, 1, 'A2', 220), (3, 1, 'B3', 220), (4, 1, 'C4', 220),
 (3, 1, 'D5', 220), (4, 1, 'D6', 220), (2, 3, 'A3', 180), (3, 3, 'B1', 180),
 (4, 7, 'A1', 250), (2, 7, 'A2', 250), (3, 7, 'C3', 250), (4, 7, 'C4', 250),
 (2, 2, 'B2', 200), (3, 5, 'C1', 160), (4, 11, 'A5', 210);
`;
