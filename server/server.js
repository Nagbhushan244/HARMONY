const express = require('express');
const cors = require('cors');
const multer = require('multer');
const path = require('path');
const wav = require('wav');
const FFT = require('fft.js');
const dotenv = require('dotenv');
const connectDB = require('./config/database'); // Assuming config is in the same directory
const Song = require('./models/Song'); // We will create this model
const Analytics = require('./models/Analytics');

// Load environment variables
dotenv.config({ path: './config/.env' });

const app = express();
const port = 3000;

// Connect to Database
connectDB();

// --- Middleware ---
app.use(cors());
app.use(express.json());
// Serve static files from the parent directory (project root)
app.use(express.static(path.join(__dirname, '..')));

// --- Multer Setup for File Uploads ---
const storage = multer.memoryStorage(); // Store file in memory
const upload = multer({
    storage: storage,
    limits: { fileSize: 50 * 1024 * 1024 }, // 50 MB limit
    fileFilter: (req, file, cb) => { // Focus on WAV for simplicity
        if (file.mimetype === 'audio/wav' || file.mimetype === 'audio/x-wav') {
            cb(null, true);
        } else {
            cb(new Error('Only .wav audio files are allowed for this demo!'), false);
        }
    }
});

// --- API Endpoints ---

// GET /api/stats - Get dashboard statistics
app.get('/api/stats', async (req, res) => {
    try {
        const totalSongs = await Song.countDocuments();
        // This is a simplified fingerprint count. A real implementation might be more complex.
        const songs = await Song.find({}, 'fingerprints');
        const totalFingerprints = songs.reduce((sum, song) => sum + (song.fingerprints ? song.fingerprints.length : 0), 0);

        res.json({
            totalSongs,
            totalFingerprints,
            recognitionAccuracy: '98.7%', // Mock data
            avgProcessing: '157ms' // Mock data
        });
    } catch (error) {
        res.status(500).json({ error: 'Error fetching stats' });
    }
});

// POST /api/train-folder - Train songs from a folder and add to DB
const fs = require('fs');
const util = require('util');
const readdir = util.promisify(fs.readdir);
const readFile = util.promisify(fs.readFile);
const writeFile = util.promisify(fs.writeFile);
const fingerprintFolder = path.join(__dirname, '..', 'fingerprints');

if (!fs.existsSync(fingerprintFolder)) {
    fs.mkdirSync(fingerprintFolder);
}

app.post('/api/train-folder', async (req, res) => {
    const folderPath = '../trained_songs'; // Folder relative to server.js
    try {
        const files = await readdir(folderPath);
        const wavFiles = files.filter(f => f.toLowerCase().endsWith('.wav'));
        let addedSongsCount = 0;
        let totalFingerprintsCount = 0;

        for (const file of wavFiles) {
            const filePath = `${folderPath}/${file}`;
            const audioBuffer = await readFile(filePath);
            const fingerprints = await generateFingerprint(audioBuffer);
            if (fingerprints && fingerprints.length > 0) {
                const title = file.replace('.wav', '');
                // Save fingerprints to file
                const fingerprintFilePath = path.join(fingerprintFolder, `${title}.json`);
                await writeFile(fingerprintFilePath, JSON.stringify({ title, fingerprints }, null, 2));

                // Save song metadata without fingerprints array
                const newSong = new Song({
                    title,
                    artist: 'Unknown',
                    album: 'Unknown',
                    year: null,
                    genre: 'Unknown',
                    fingerprints: [], // Empty array or remove field
                    fingerprintCount: fingerprints.length
                });
                await newSong.save();
                addedSongsCount++;
                totalFingerprintsCount += fingerprints.length;
            }
        }

        res.json({
            message: `Trained and added ${addedSongsCount} songs from folder with fingerprints saved to files.`,
            totalSongs: addedSongsCount,
            totalFingerprints: totalFingerprintsCount
        });
    } catch (error) {
        console.error('Error training from folder:', error);
        res.status(500).json({ error: 'Failed to train songs from folder.' });
    }
});

// GET /api/songs - Get all songs
app.get('/api/songs', async (req, res) => {
    try {
        const songs = await Song.find().sort({ dateAdded: -1 });
        res.json(songs);
    } catch (error) {
        res.status(500).json({ error: 'Error fetching songs' });
    }
});

// POST /api/songs - Add a new song
app.post('/api/songs', upload.single('audioFile'), async (req, res) => {
    const { title, artist, album, year, genre } = req.body;

    if (!title || !artist) {
        return res.status(400).json({ error: 'Title and Artist are required.' });
    }

    if (!req.file) {
        return res.status(400).json({ error: 'Audio file is required for fingerprinting.' });
    }

    try {
        const fingerprints = await generateFingerprint(req.file.buffer);
        if (!fingerprints || fingerprints.length === 0) {
            return res.status(400).json({ error: 'Could not generate a fingerprint from the provided audio file.' });
        }

        const newSong = new Song({
            title,
            artist,
            album,
            year,
            genre,
            fingerprints
        });

        await newSong.save();
        res.status(201).json(newSong);
    } catch (error) {
        console.error('Error saving song:', error);
        res.status(500).json({ error: 'Failed to save song.' });
    }
});

// POST /api/recognize-file - Recognize an uploaded audio file
app.post('/api/recognize-file', upload.single('audioFile'), async (req, res) => {
    if (!req.file) {
        return res.status(400).json({ error: 'No audio file provided.' });
    }

    console.log(`Received file for recognition: ${req.file.originalname}`);
    // Extract advanced settings from the form data
    const settings = req.body || {};
    console.log('Recognition with settings:', settings);

    try {
        const startTime = Date.now();
        const uploadedFileBuffer = req.file.buffer;

        // 1. Generate fingerprint from the uploaded audio clip
        const clipFingerprint = await generateFingerprint(uploadedFileBuffer, settings);

        if (!clipFingerprint || clipFingerprint.length === 0) {
            return res.status(400).json({ error: 'Could not process audio file to generate fingerprint.' });
        }

        // 2. Find the best match from our database
        const { bestMatch, confidence } = await findBestMatch(clipFingerprint);
        const processingTime = Date.now() - startTime;

        if (bestMatch && confidence > 0.3) { // Set a confidence threshold
            res.json({
                success: true,
                matches: [{ song: bestMatch, confidence: confidence, offset: 0 }], // Offset is complex, omitted here
                processingTime: processingTime
            });
        } else {
            res.json({
                success: false,
                matches: [],
                processingTime: processingTime
            });
        }
    } catch (error) {
        console.error('Recognition error:', error);
        res.status(500).json({ error: 'An error occurred during recognition.' });
    }
});

// GET /api/songs/:id - Get a single song
app.get('/api/songs/:id', async (req, res) => {
    try {
        const song = await Song.findById(req.params.id);
        if (!song) return res.status(404).json({ error: 'Song not found' });
        res.json(song);
    } catch (error) {
        res.status(500).json({ error: 'Error fetching song' });
    }
});

// PUT /api/songs/:id - Update a song
app.put('/api/songs/:id', async (req, res) => {
    try {
        const song = await Song.findByIdAndUpdate(req.params.id, req.body, { new: true, runValidators: true });
        if (!song) return res.status(404).json({ error: 'Song not found' });
        res.json(song);
    } catch (error) {
        res.status(400).json({ error: error.message });
    }
});

// DELETE /api/songs/:id - Delete a song
app.delete('/api/songs/:id', async (req, res) => {
    try {
        const song = await Song.findByIdAndDelete(req.params.id);
        if (!song) return res.status(404).json({ error: 'Song not found' });
        res.json({ message: 'Song deleted successfully' });
    } catch (error) {
        res.status(500).json({ error: 'Error deleting song' });
    }
});

// GET /api/analytics - Get analytics data
app.get('/api/analytics', async (req, res) => {
    try {
        const analytics = await Analytics.getAnalytics();
        res.json(analytics);
    } catch (error) {
        res.status(500).json({ error: 'Error fetching analytics' });
    }
});

// GET /api/analytics/history - Get recognition history
app.get('/api/analytics/history', async (req, res) => {
    try {
        const analytics = await Analytics.getAnalytics();
        res.json(analytics.recognitionHistory);
    } catch (error) {
        res.status(500).json({ error: 'Error fetching history' });
    }
});

// DELETE /api/analytics/history - Clear recognition history
app.delete('/api/analytics/history', async (req, res) => {
    try {
        const analytics = await Analytics.getAnalytics();
        analytics.recognitionHistory = [];
        await analytics.save();
        res.json({ message: 'History cleared successfully' });
    } catch (error) {
        res.status(500).json({ error: 'Error clearing history' });
    }
});

// GET /api/export/database - Export database
app.get('/api/export/database', async (req, res) => {
    try {
        const songs = await Song.find().lean();
        const analytics = await Analytics.findOne().lean();
        const exportData = {
            songs,
            analytics,
            exportedAt: new Date(),
            version: '1.0'
        };
        res.setHeader('Content-Type', 'application/json');
        res.setHeader('Content-Disposition', 'attachment; filename="shazam-clone-database.json"');
        res.json(exportData);
    } catch (error) {
        res.status(500).json({ error: 'Error exporting database' });
    }
});

// POST /api/import/database - Import database
app.post('/api/import/database', upload.single('databaseFile'), async (req, res) => {
    if (!req.file) {
        return res.status(400).json({ error: 'No database file uploaded' });
    }

    try {
        const importData = JSON.parse(req.file.buffer.toString());

        if (importData.songs) {
            // Clear existing songs
            await Song.deleteMany({});
            // Insert new songs
            await Song.insertMany(importData.songs);
        }

        if (importData.analytics) {
            // Clear existing analytics
            await Analytics.deleteMany({});
            // Insert new analytics
            await Analytics.create(importData.analytics);
        }

        res.json({ message: 'Database imported successfully' });
    } catch (error) {
        res.status(500).json({ error: 'Error importing database' });
    }
});

// POST /api/database/optimize - Optimize database
app.post('/api/database/optimize', async (req, res) => {
    try {
        // Rebuild indexes
        await Song.collection.reIndex();
        await Analytics.collection.reIndex();

        // Update fingerprint counts
        const songs = await Song.find();
        for (const song of songs) {
            song.fingerprintCount = song.fingerprints.length;
            await song.save();
        }

        res.json({ message: 'Database optimized successfully' });
    } catch (error) {
        res.status(500).json({ error: 'Error optimizing database' });
    }
});

// POST /api/database/cleanup - Clean up duplicates
app.post('/api/database/cleanup', async (req, res) => {
    try {
        const duplicates = await Song.aggregate([
            {
                $group: {
                    _id: { title: '$title', artist: '$artist' },
                    docs: { $push: '$_id' },
                    count: { $sum: 1 }
                }
            },
            { $match: { count: { $gt: 1 } } }
        ]);

        let removed = 0;
        for (const dup of duplicates) {
            // Keep the first one, remove others
            const toRemove = dup.docs.slice(1);
            await Song.deleteMany({ _id: { $in: toRemove } });
            removed += toRemove.length;
        }

        res.json({ message: `Cleaned up ${removed} duplicate songs` });
    } catch (error) {
        res.status(500).json({ error: 'Error cleaning up database' });
    }
});

// GET /api/database/stats - Get detailed database stats
app.get('/api/database/stats', async (req, res) => {
    try {
        const totalSongs = await Song.countDocuments();
        const totalFingerprints = await Song.aggregate([
            { $group: { _id: null, total: { $sum: '$fingerprintCount' } } }
        ]);
        const dbStats = await mongoose.connection.db.stats();
        const genreStats = await Song.aggregate([
            { $group: { _id: '$genre', count: { $sum: 1 } } },
            { $sort: { count: -1 } }
        ]);

        res.json({
            totalSongs,
            totalFingerprints: totalFingerprints[0]?.total || 0,
            databaseSize: dbStats.dataSize || 0,
            avgFingerprintsPerSong: totalSongs > 0 ? (totalFingerprints[0]?.total || 0) / totalSongs : 0,
            genreDistribution: genreStats
        });
    } catch (error) {
        res.status(500).json({ error: 'Error fetching database stats' });
    }
});


// --- Audio Fingerprinting & Matching Logic ---

const FFT_SIZE = 4096;
const DEFAULT_PEAK_THRESHOLD = 0.01; // Adjusted for normalized magnitudes (0-1 range)

function generateFingerprint(audioBuffer, options = {}) {
    // Use provided peak threshold or fall back to the default
    const peakThreshold = parseFloat(options.peakThreshold) || DEFAULT_PEAK_THRESHOLD;
    console.log(`Using Peak Threshold: ${peakThreshold}`);
    try {
        const reader = new wav.Reader();
        const fingerprints = new Set();
        let accumulatedData = Buffer.alloc(0);

        return new Promise((resolve, reject) => {
            reader.on('format', (format) => {
                console.log('WAV format:', format);
                const fft = new FFT(FFT_SIZE);
                const out = fft.createComplexArray();

                const bytesPerSample = format.bitDepth / 8;
                const samplesPerFrame = format.channels;
                const bytesPerFrame = bytesPerSample * samplesPerFrame;
                const numSamplesNeeded = FFT_SIZE;
                const bytesNeeded = numSamplesNeeded * bytesPerFrame;

                console.log('bytesPerSample:', bytesPerSample, 'samplesPerFrame:', samplesPerFrame, 'bytesPerFrame:', bytesPerFrame, 'bytesNeeded:', bytesNeeded);

                reader.on('data', (chunk) => {
                    console.log('Received chunk of length:', chunk.length);
                    accumulatedData = Buffer.concat([accumulatedData, chunk]);

                    console.log('Accumulated data length:', accumulatedData.length);

                    if (accumulatedData.length >= bytesNeeded) {
                        console.log('Processing accumulated data');
                        const samples = [];
                        for (let i = 0; i < numSamplesNeeded; i++) {
                            const offset = i * bytesPerFrame;
                            if (offset + bytesPerSample <= accumulatedData.length) {
                                let sample = 0;
                                if (format.bitDepth === 16) {
                                    sample = accumulatedData.readInt16LE(offset) / 32768; // Normalize to -1 to 1
                                } else if (format.bitDepth === 8) {
                                    sample = accumulatedData.readInt8(offset) / 128; // Normalize
                                } else if (format.bitDepth === 24) {
                                    sample = accumulatedData.readIntLE(offset, 3) / 8388608; // 2^23
                                } else if (format.bitDepth === 32) {
                                    sample = accumulatedData.readInt32LE(offset) / 2147483648; // 2^31
                                } else {
                                    console.log('Unsupported bitDepth:', format.bitDepth);
                                }
                                // Take left channel if stereo
                                samples.push(sample);
                            }
                        }

                        console.log('Samples collected:', samples.length);
                        if (samples.length >= FFT_SIZE) {
                            const input = new Float32Array(samples.slice(0, FFT_SIZE));
                            fft.realTransform(out, input);
                            const magnitudes = [];
                            for (let i = 0; i < FFT_SIZE / 2; i++) {
                                magnitudes.push(Math.sqrt(out[i * 2] ** 2 + out[i * 2 + 1] ** 2) / (FFT_SIZE / 2));
                            }

                            console.log('Max magnitude:', Math.max(...magnitudes));
                            // Find peaks in the frequency spectrum
                            for (let i = 1; i < magnitudes.length - 1; i++) {
                                if (magnitudes[i] > peakThreshold && magnitudes[i] > magnitudes[i - 1] && magnitudes[i] > magnitudes[i + 1]) {
                                    fingerprints.add(i); // Add the frequency bin index as a feature
                                }
                            }
                            console.log('Fingerprints found:', fingerprints.size);
                        }
                    }
                });

                reader.on('end', () => {
                    console.log('Reader ended, fingerprints:', fingerprints.size);
                    resolve(Array.from(fingerprints));
                });
                reader.on('error', (err) => {
                    console.error('Reader error:', err);
                    reject(err);
                });
            });

            // Pipe buffer to wav reader
            const stream = require('stream');
            const bufferStream = new stream.PassThrough();
            bufferStream.end(audioBuffer);
            bufferStream.pipe(reader);
        });
    } catch (e) {
        console.error("Error generating fingerprint:", e);
        return null;
    }
}

const fs = require('fs');
const path = require('path');

async function findBestMatch(clipFingerprint) {
    let bestMatch = null;
    let maxConfidence = 0;

    if (!clipFingerprint || clipFingerprint.length === 0) {
        return { bestMatch: null, confidence: 0 };
    }

    // Load all fingerprint files from the fingerprints folder
    const fingerprintFolder = path.join(__dirname, '..', 'fingerprints');
    const files = await fs.promises.readdir(fingerprintFolder);

    const clipFingerprintSet = new Set(clipFingerprint);

    for (const file of files) {
        if (file.endsWith('.json')) {
            const filePath = path.join(fingerprintFolder, file);
            const data = JSON.parse(await fs.promises.readFile(filePath, 'utf-8'));
            const songFingerprints = data.fingerprints || [];

            const intersection = new Set(songFingerprints.filter(fp => clipFingerprintSet.has(fp)));
            const union = new Set([...songFingerprints, ...clipFingerprintSet]);
            const confidence = union.size > 0 ? intersection.size / union.size : 0;

            if (confidence > maxConfidence) {
                maxConfidence = confidence;
                bestMatch = { title: data.title };
            }
        }
    }

    return { bestMatch, confidence: maxConfidence };
}

// --- Server Start ---
const server = app.listen(port, () => {
    console.log(`Shazam Clone server listening at http://localhost:${port}`);
    console.log('Serving frontend from:', path.join(__dirname, '..'));
});

module.exports = server; // Export for testing purposes