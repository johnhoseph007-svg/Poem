PRAGMA journal_mode = WAL;

CREATE TABLE IF NOT EXISTS poems (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  slug TEXT UNIQUE NOT NULL,
  title TEXT NOT NULL,
  excerpt TEXT DEFAULT '',
  body TEXT NOT NULL,
  category TEXT DEFAULT 'General',
  moods TEXT DEFAULT '[]',
  language TEXT DEFAULT 'en',
  cover_url TEXT DEFAULT '',
  audio_url TEXT DEFAULT '',
  audio_duration INTEGER DEFAULT 0,
  status TEXT DEFAULT 'draft',
  featured INTEGER DEFAULT 0,
  premium INTEGER DEFAULT 0,
  price_cents INTEGER DEFAULT 0,
  views INTEGER DEFAULT 0,
  likes_count INTEGER DEFAULT 0,
  rating_avg REAL DEFAULT 0,
  rating_count INTEGER DEFAULT 0,
  comments_count INTEGER DEFAULT 0,
  read_seconds INTEGER DEFAULT 60,
  published_at TEXT,
  created_at TEXT DEFAULT (datetime('now')),
  updated_at TEXT DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS poem_translations (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  poem_id INTEGER NOT NULL REFERENCES poems(id) ON DELETE CASCADE,
  lang TEXT NOT NULL,
  title TEXT NOT NULL,
  body TEXT NOT NULL,
  UNIQUE(poem_id, lang)
);

CREATE TABLE IF NOT EXISTS users (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  email TEXT UNIQUE NOT NULL,
  name TEXT DEFAULT '',
  created_at TEXT DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS sessions (
  token TEXT PRIMARY KEY,
  user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  expires_at TEXT NOT NULL,
  created_at TEXT DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS auth_codes (
  code TEXT PRIMARY KEY,
  email TEXT NOT NULL,
  expires_at TEXT NOT NULL,
  used INTEGER DEFAULT 0
);

CREATE TABLE IF NOT EXISTS comments (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  poem_id INTEGER NOT NULL REFERENCES poems(id) ON DELETE CASCADE,
  user_id INTEGER REFERENCES users(id) ON DELETE SET NULL,
  author_name TEXT NOT NULL,
  body TEXT NOT NULL,
  status TEXT DEFAULT 'approved',
  created_at TEXT DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS ratings (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  poem_id INTEGER NOT NULL REFERENCES poems(id) ON DELETE CASCADE,
  user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  stars INTEGER NOT NULL CHECK(stars BETWEEN 1 AND 5),
  review TEXT DEFAULT '',
  created_at TEXT DEFAULT (datetime('now')),
  UNIQUE(poem_id, user_id)
);

CREATE TABLE IF NOT EXISTS likes (
  poem_id INTEGER NOT NULL REFERENCES poems(id) ON DELETE CASCADE,
  user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  created_at TEXT DEFAULT (datetime('now')),
  PRIMARY KEY (poem_id, user_id)
);

CREATE TABLE IF NOT EXISTS views (
  poem_id INTEGER NOT NULL REFERENCES poems(id) ON DELETE CASCADE,
  viewer_hash TEXT NOT NULL,
  viewed_at TEXT DEFAULT (datetime('now')),
  PRIMARY KEY (poem_id, viewer_hash)
);

CREATE TABLE IF NOT EXISTS poem_requests (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  name TEXT NOT NULL,
  email TEXT NOT NULL,
  topic TEXT NOT NULL,
  occasion TEXT DEFAULT '',
  mood TEXT DEFAULT '',
  dedication TEXT DEFAULT '',
  message TEXT DEFAULT '',
  status TEXT DEFAULT 'new',
  created_at TEXT DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS commissions (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  user_id INTEGER REFERENCES users(id) ON DELETE SET NULL,
  email TEXT NOT NULL,
  occasion TEXT NOT NULL,
  details TEXT NOT NULL,
  budget TEXT DEFAULT '',
  deadline TEXT DEFAULT '',
  status TEXT DEFAULT 'new',
  payment_ref TEXT DEFAULT '',
  delivery_text TEXT DEFAULT '',
  created_at TEXT DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS premium_unlocks (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  poem_id INTEGER NOT NULL REFERENCES poems(id) ON DELETE CASCADE,
  user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  payment_ref TEXT DEFAULT '',
  created_at TEXT DEFAULT (datetime('now')),
  UNIQUE(poem_id, user_id)
);

CREATE TABLE IF NOT EXISTS newsletter (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  email TEXT UNIQUE NOT NULL,
  created_at TEXT DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS testimonials (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  name TEXT NOT NULL,
  message TEXT NOT NULL,
  status TEXT DEFAULT 'pending',
  created_at TEXT DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS settings (
  key TEXT PRIMARY KEY,
  value TEXT DEFAULT ''
);

CREATE TABLE IF NOT EXISTS analytics_events (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  poem_id INTEGER REFERENCES poems(id) ON DELETE CASCADE,
  event TEXT NOT NULL,
  meta TEXT DEFAULT '',
  created_at TEXT DEFAULT (datetime('now'))
);

CREATE INDEX IF NOT EXISTS idx_poems_status ON poems(status, published_at);
CREATE INDEX IF NOT EXISTS idx_comments_poem ON comments(poem_id, status);
CREATE INDEX IF NOT EXISTS idx_views_poem ON views(poem_id);
CREATE INDEX IF NOT EXISTS idx_events_poem ON analytics_events(poem_id, event);
