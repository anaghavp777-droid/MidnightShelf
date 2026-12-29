const express = require('express');
const path = require('node:path');
const fs = require('node:fs');
const { DatabaseSync } = require('node:sqlite');

// Load secrets such as GEMINI_API_KEY from server/.env
const envFile = path.join(__dirname, '.env');
if (fs.existsSync(envFile)) process.loadEnvFile(envFile);

const db = new DatabaseSync(path.join(__dirname, 'shelf.db'));
db.exec(`
  CREATE TABLE IF NOT EXISTS books (id INTEGER PRIMARY KEY, genre TEXT, title TEXT, author TEXT);
  CREATE TABLE IF NOT EXISTS favourites (user TEXT, book INTEGER, PRIMARY KEY (user, book));
  CREATE TABLE IF NOT EXISTS progress (user TEXT, book INTEGER, page INTEGER, updated INTEGER,
    PRIMARY KEY (user, book));
`);

// Add new books here, then restart the server
const seed = [
  [345, 'Horror', 'Dracula', 'Bram Stoker'],
  [84, 'Horror', 'Frankenstein', 'Mary Shelley'],
  [43, 'Horror', 'Jekyll and Hyde', 'R. L. Stevenson'],
  [209, 'Horror', 'The Turn of the Screw', 'Henry James'],
  [1661, 'Detective', 'Adventures of Sherlock Holmes', 'Arthur Conan Doyle'],
  [2852, 'Detective', 'The Hound of the Baskervilles', 'Arthur Conan Doyle'],
  [244, 'Detective', 'A Study in Scarlet', 'Arthur Conan Doyle'],
  [155, 'Detective', 'The Moonstone', 'Wilkie Collins'],
  [174, 'Psychological', 'The Picture of Dorian Gray', 'Oscar Wilde'],
  [2554, 'Psychological', 'Crime and Punishment', 'Fyodor Dostoevsky'],
  [1952, 'Psychological', 'The Yellow Wallpaper', 'C. P. Gilman'],
  [600, 'Psychological', 'Notes from Underground', 'Fyodor Dostoevsky'],
];
const insert = db.prepare('INSERT OR IGNORE INTO books VALUES (?, ?, ?, ?)');
seed.forEach((row) => insert.run(...row));

const app = express();
app.use(express.json());
require('./ai')(app);
app.get('/books', (req, res) => res.json(db.prepare('SELECT * FROM books').all()));

app.get('/users/:user', (req, res) => {
  const { user } = req.params;
  res.json({
    favs: db.prepare('SELECT book FROM favourites WHERE user = ?').all(user).map((r) => r.book),
    progress: db.prepare('SELECT book, page FROM progress WHERE user = ? ORDER BY updated DESC').all(user),
  });
});

app.put('/users/:user/favs/:book', (req, res) => {
  db.prepare('INSERT OR IGNORE INTO favourites VALUES (?, ?)').run(req.params.user, Number(req.params.book));
  res.sendStatus(204);
});

app.delete('/users/:user/favs/:book', (req, res) => {
  db.prepare('DELETE FROM favourites WHERE user = ? AND book = ?').run(req.params.user, Number(req.params.book));
  res.sendStatus(204);
});

app.put('/users/:user/progress/:book', (req, res) => {
  const page = Number(req.body.page);
  if (!Number.isInteger(page) || page < 0) return res.sendStatus(400);
  db.prepare('INSERT OR REPLACE INTO progress VALUES (?, ?, ?, ?)')
    .run(req.params.user, Number(req.params.book), page, Date.now());
  res.sendStatus(204);
});

app.listen(3000, () => console.log('Server running on port 3000'));
