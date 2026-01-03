const mongoose = require('mongoose');

const FingerprintSchema = new mongoose.Schema({
  hash: { type: String, required: true, index: true },
  timeOffset: { type: Number, required: true },
});

const SongSchema = new mongoose.Schema({
  title: { type: String, required: true, index: true },
  artist: { type: String, required: true, index: true },
  album: { type: String },
  year: { type: Number },
  genre: { type: String },
  duration: { type: String },
  country: { type: String },
  language: { type: String },
  recordLabel: { type: String },
  composer: { type: String },
  artworkUrl: { type: String },
  audioFilePath: { type: String }, // Path to the stored audio file
  fingerprints: [FingerprintSchema],
  dateAdded: { type: Date, default: Date.now },
});

module.exports = mongoose.model('Song', SongSchema);
