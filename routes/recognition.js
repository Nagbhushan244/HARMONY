const express = require('express');
const Song = require('../models/Song');
const router = express.Router();

// POST /api/recognition - Recognize song from fingerprints
router.post('/', async (req, res) => {
  try {
    const { fingerprints } = req.body;
    if (!fingerprints || !Array.isArray(fingerprints)) {
      return res.status(400).json({ error: 'Fingerprints array is required' });
    }

    // Extract hashes from fingerprints
    const hashes = fingerprints.map(fp => fp.hash);

    // Find songs that have matching hashes
    const matches = await Song.aggregate([
      {
        $match: {
          'fingerprints.hash': { $in: hashes }
        }
      },
      {
        $unwind: '$fingerprints'
      },
      {
        $match: {
          'fingerprints.hash': { $in: hashes }
        }
      },
      {
        $group: {
          _id: '$_id',
          title: { $first: '$title' },
          artist: { $first: '$artist' },
          album: { $first: '$album' },
          year: { $first: '$year' },
          genre: { $first: '$genre' },
          duration: { $first: '$duration' },
          artworkUrl: { $first: '$artworkUrl' },
          matchCount: { $sum: 1 },
          fingerprints: { $push: '$fingerprints' }
        }
      },
      {
        $sort: { matchCount: -1 }
      },
      {
        $limit: 5
      }
    ]);

    // Calculate confidence scores
    const results = matches.map(match => {
      const confidence = Math.min(match.matchCount / fingerprints.length, 1);
      return {
        song: {
          id: match._id,
          title: match.title,
          artist: match.artist,
          album: match.album,
          year: match.year,
          genre: match.genre,
          duration: match.duration,
          artworkUrl: match.artworkUrl
        },
        confidence: Math.round(confidence * 100) / 100,
        matchCount: match.matchCount
      };
    });

    res.json({ results });
  } catch (error) {
    console.error('Recognition error:', error);
    res.status(500).json({ error: 'Recognition failed' });
  }
});

// POST /api/recognition/bulk - Bulk recognition for analytics
router.post('/bulk', async (req, res) => {
  try {
    const { fingerprints } = req.body;
    if (!fingerprints || !Array.isArray(fingerprints)) {
      return res.status(400).json({ error: 'Fingerprints array is required' });
    }

    const hashes = fingerprints.map(fp => fp.hash);
    const matchCount = await Song.countDocuments({
      'fingerprints.hash': { $in: hashes }
    });

    res.json({ matchCount });
  } catch (error) {
    res.status(500).json({ error: 'Bulk recognition failed' });
  }
});

module.exports = router;
