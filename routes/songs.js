const express = require('express');
const { body, validationResult } = require('express-validator');
const Song = require('../models/Song');
const path = require('path');
const fs = require('fs');
const router = express.Router();

const TRAINED_SONGS_DIR = path.join(__dirname, '..', 'trained_songs');

// Ensure the trained songs directory exists
if (!fs.existsSync(TRAINED_SONGS_DIR)) {
  fs.mkdirSync(TRAINED_SONGS_DIR, { recursive: true });
}

// GET /api/songs - Get all songs with optional query filters
router.get('/', async (req, res) => {
  try {
    const { search, genre, sort } = req.query;
    let filter = {};
    if (search) {
      const regex = new RegExp(search, 'i');
      filter.$or = [{ title: regex }, { artist: regex }, { album: regex }];
    }
    if (genre) {
      filter.genre = genre;
    }
    let query = Song.find(filter);
    if (sort) {
      const sortOptions = {};
      sortOptions[sort] = 1;
      query = query.sort(sortOptions);
    }
    const songs = await query.exec();
    res.json(songs);
  } catch (error) {
    res.status(500).json({ error: 'Failed to fetch songs' });
  }
});

// GET /api/songs/:id - Get song by ID
router.get('/:id', async (req, res) => {
  try {
    const song = await Song.findById(req.params.id);
    if (!song) {
      return res.status(404).json({ error: 'Song not found' });
    }
    res.json(song);
  } catch (error) {
    res.status(500).json({ error: 'Failed to fetch song' });
  }
});

// POST /api/songs - Add new song with optional audio file upload
router.post(
  '/',
  [
    body('title').notEmpty().withMessage('Title is required'),
    body('artist').notEmpty().withMessage('Artist is required'),
  ],
  async (req, res) => {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({ errors: errors.array() });
    }
    try {
      const songData = req.body;

      // If audio file data is provided as base64, save it to trained_songs folder
      if (songData.audioFileBase64 && songData.fileName) {
        const base64Data = songData.audioFileBase64.replace(/^data:audio\/\w+;base64,/, '');
        const filePath = path.join(TRAINED_SONGS_DIR, songData.fileName);
        fs.writeFileSync(filePath, base64Data, 'base64');
        songData.audioFilePath = filePath;
        delete songData.audioFileBase64;
        delete songData.fileName;
      }

      const song = new Song(songData);
      await song.save();
      res.status(201).json(song);
    } catch (error) {
      res.status(500).json({ error: 'Failed to add song' });
    }
  }
);

// PUT /api/songs/:id - Update song by ID
router.put('/:id', async (req, res) => {
  try {
    const song = await Song.findByIdAndUpdate(req.params.id, req.body, { new: true });
    if (!song) {
      return res.status(404).json({ error: 'Song not found' });
    }
    res.json(song);
  } catch (error) {
    res.status(500).json({ error: 'Failed to update song' });
  }
});

// DELETE /api/songs/:id - Delete song by ID
router.delete('/:id', async (req, res) => {
  try {
    const song = await Song.findByIdAndDelete(req.params.id);
    if (!song) {
      return res.status(404).json({ error: 'Song not found' });
    }
    res.json({ message: 'Song deleted' });
  } catch (error) {
    res.status(500).json({ error: 'Failed to delete song' });
  }
});

module.exports = router;
