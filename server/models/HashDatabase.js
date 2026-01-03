const mongoose = require('mongoose');

const hashEntrySchema = new mongoose.Schema({
  hash: {
    type: String,
    required: true,
    index: true
  },
  songId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Song',
    required: true,
    index: true
  },
  time: {
    type: Number,
    required: true
  },
  frequency: {
    type: Number,
    required: true
