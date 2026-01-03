# Harmony - Professional Audio Recognition System

A Shazam-like clone built with advanced fingerprinting algorithms and real-time audio analysis. This web application allows users to recognize songs by recording or uploading audio snippets, manage a song database, and perform analytics on recognition performance.

## Features

- **Real-time Audio Recognition**: Record live audio or upload files for instant song identification
- **Advanced Fingerprinting**: Uses spectrogram analysis and peak constellation hashing
- **Song Database Management**: Add, edit, and organize your music library
- **Analytics Dashboard**: Track recognition accuracy, processing times, and performance metrics
- **Database Tools**: Export/import databases, maintenance operations
- **Responsive UI**: Modern, dark-mode enabled interface

## Tech Stack

- **Frontend**: HTML5, CSS3, JavaScript (ES6+)
- **Backend**: Python Flask with SQLite database
- **Audio Processing**: Web Audio API, FFT analysis
- **Visualization**: Canvas-based real-time spectrograms and waveforms
- **External Services**: ACRCloud integration for commercial-grade recognition

## Installation

1. Clone the repository:
```bash
git clone https://github.com/Nagbhushan244/HARMONY.git
cd HARMONY
```

2. Install Python dependencies:
```bash
pip install -r requirements.txt
```

3. Set up ACRCloud credentials (optional for full functionality):
   - Sign up at [ACRCloud](https://www.acrcloud.com/)
   - Create a `.env` file with your credentials:
   ```
   ACR_HOST=your_host
   ACR_ACCESS_KEY=your_access_key
   ACR_ACCESS_SECRET=your_access_secret
   ```

4. Initialize the database:
```bash
python server.py init-db
```

## Usage

1. Start the server:
```bash
python server.py
```

2. Open your browser and navigate to `http://localhost:3000`

3. Start recognizing songs by clicking "Start Recording" or uploading audio files

## API Endpoints

- `GET /api/stats` - Get system statistics
- `GET /api/songs` - Retrieve all songs
- `POST /api/songs` - Add a new song
- `PUT /api/songs/<id>` - Update song metadata
- `DELETE /api/songs/<id>` - Delete a song
- `POST /api/recognize-file` - Recognize audio from uploaded file

## Project Structure

```
├── index.html          # Main web interface
├── app.js              # Frontend JavaScript logic
├── style.css           # Application styles
├── server.py           # Flask backend server
├── schema.sql          # Database schema
├── requirements.txt    # Python dependencies
├── package.json        # Node.js dependencies (if any)
├── fingerprints/       # Generated fingerprint data
├── trained_songs/      # Sample audio files
└── server/             # Additional server components
```

## Contributing

1. Fork the repository
2. Create a feature branch
3. Make your changes
4. Test thoroughly
5. Submit a pull request

## License

This project is licensed under the ISC License - see the LICENSE file for details.

## Acknowledgments

- Inspired by Shazam's audio fingerprinting technology
- Uses ACRCloud for commercial audio recognition
- Built with modern web technologies and Python Flask
