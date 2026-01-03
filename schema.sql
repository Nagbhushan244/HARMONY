-- schema.sql

-- Table for storing song metadata
-- acr_id is the unique identifier from the ACRCloud service
CREATE TABLE IF NOT EXISTS songs (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    title TEXT NOT NULL,
    artist TEXT NOT NULL,
    album TEXT,
    year INTEGER,
    genre TEXT,
    duration TEXT,
    country TEXT,
    language TEXT,
    recordLabel TEXT,
    composer TEXT,
    artworkUrl TEXT,
    dateAdded TEXT NOT NULL,
    acr_id TEXT UNIQUE
);