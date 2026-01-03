import os
from flask import Flask, request, jsonify, send_from_directory, g
from flask_cors import CORS
import time
import sqlite3
import base64
import hmac
import hashlib
import requests
from dotenv import load_dotenv

load_dotenv() # Load environment variables from .env file

# --- Initialization ---
print("Initializing Flask server with ACRCloud integration...")
app = Flask(__name__, static_folder=None)
CORS(app)

DATABASE = 'database.db'

# --- ACRCloud Configuration ---
class ACRCloudManager:
    def __init__(self):
        self.host = os.getenv('ACR_HOST')
        self.access_key = os.getenv('ACR_ACCESS_KEY')
        self.access_secret = os.getenv('ACR_ACCESS_SECRET')

        if not all([self.host, self.access_key, self.access_secret]) or 'your_host' in self.host:
            print("\n\n*** WARNING: ACRCloud credentials are not set in the .env file. ***")
            print("*** The application will not be able to recognize or add songs. ***")
            print("*** Please sign up at https://www.acrcloud.com/ for a free account. ***\n\n")

    def _post_request(self, endpoint, data, files):
        if not self.host or 'your_host' in self.host:
            return {"status": {"msg": "ACRCloud not configured", "code": 3001}}, 500

        url = f"https://{self.host}{endpoint}"
        timestamp = str(time.time())
        
        string_to_sign = f"POST\n{endpoint}\n{self.access_key}\n{data['data_type']}\n{data['signature_version']}\n{timestamp}"
        signature = base64.b64encode(hmac.new(self.access_secret.encode(), string_to_sign.encode(), digestmod=hashlib.sha1).digest())

        data['access_key'] = self.access_key
        data['timestamp'] = timestamp
        data['signature'] = signature

        try:
            r = requests.post(url, files=files, data=data)
            r.raise_for_status()
            return r.json(), r.status_code
        except requests.exceptions.RequestException as e:
            print(f"ACRCloud API request failed: {e}")
            return {"status": {"msg": f"API request error: {e}", "code": 1001}}, 500

    def upload_song(self, audio_file, title):
        data = {
            'title': title,
            'data_type': 'audio',
            'signature_version': '1'
        }
        files = {'audio_file': (audio_file.filename, audio_file.read())}
        return self._post_request('/v1/audios', data, files)

    def recognize_song(self, audio_file):
        data = {
            'sample_bytes': str(len(audio_file.read())),
            'data_type': 'audio',
            'signature_version': '1'
        }
        audio_file.seek(0) # Reset file pointer after getting size
        files = {'sample': audio_file}
        return self._post_request('/v1/identify', data, files)

    def delete_song(self, acr_id):
        endpoint = f"/v1/audios/{acr_id}"
        timestamp = str(time.time())
        
        string_to_sign = f"DELETE\n{endpoint}\n{self.access_key}\n\n1\n{timestamp}"
        signature = base64.b64encode(hmac.new(self.access_secret.encode(), string_to_sign.encode(), digestmod=hashlib.sha1).digest())

        headers = {
            'access-key': self.access_key,
            'timestamp': timestamp,
            'signature': signature
        }
        
        try:
            r = requests.delete(f"https://{self.host}{endpoint}", headers=headers)
            r.raise_for_status()
            return r.json(), r.status_code
        except requests.exceptions.RequestException as e:
            print(f"ACRCloud API delete failed: {e}")
            return {"status": {"msg": f"API delete error: {e}", "code": 1001}}, 500

acr_manager = ACRCloudManager()

# --- Database Setup ---
def get_db():
    """Opens a new database connection if there is none yet for the current application context."""
    if 'db' not in g:
        g.db = sqlite3.connect(DATABASE, detect_types=sqlite3.PARSE_DECLTYPES)
        g.db.row_factory = sqlite3.Row
    return g.db

@app.teardown_appcontext
def close_db(e=None):
    """Closes the database again at the end of the request."""
    db = g.pop('db', None)
    if db is not None:
        db.close()

def init_db():
    """Initializes the database and creates tables if they don't exist."""
    with app.app_context():
        db = get_db()
        with app.open_resource('schema.sql', mode='r') as f:
            db.cursor().executescript(f.read())
        db.commit()

def dict_from_row(row):
    """Converts a sqlite3.Row object to a dictionary."""
    return dict(row) if row else None

@app.cli.command('init-db')
def init_db_command():
    """CLI command to initialize the database."""
    init_db()
    print('Initialized the database.')
    
# --- Static File Serving ---
@app.route('/')
def serve_index():
    return send_from_directory('.', 'index.html')

@app.route('/favicon.ico')
def favicon():
    # Return a 204 No Content response to prevent 404 errors for the missing favicon.
    return '', 204

@app.route('/<path:path>')
def serve_static(path):
    return send_from_directory('.', path)

# --- API Endpoints ---
@app.route('/api/stats', methods=['GET'])
def get_stats():
    db = get_db()
    total_songs = db.execute('SELECT COUNT(id) FROM songs').fetchone()[0]
    return jsonify({
        "totalSongs": total_songs,
        "totalFingerprints": total_songs, # Re-purpose to show song count, as fingerprints are now external
        "recognitionAccuracy": "N/A",
        "avgProcessing": "N/A"
    })

@app.route('/api/songs', methods=['GET'])
def get_songs():
    db = get_db()
    songs_cursor = db.execute('SELECT * FROM songs ORDER BY title ASC').fetchall()
    songs = [dict_from_row(row) for row in songs_cursor]
    return jsonify(songs)

@app.route('/api/songs', methods=['POST'])
def add_song():
    if 'audioFile' not in request.files:
        return jsonify({"error": "No audio file provided for fingerprinting."}), 400

    file = request.files['audioFile']
    data = request.form

    if not data.get('title') or not data.get('artist'):
        return jsonify({"error": "Title and Artist are required."}), 400

    # 1. Upload to ACRCloud
    response, status_code = acr_manager.upload_song(file, data.get('title'))
    
    if status_code != 200 or 'acr_id' not in response:
        error_msg = response.get('status', {}).get('msg', 'ACRCloud upload failed')
        print(f"ACRCloud upload error: {error_msg}")
        return jsonify({"error": error_msg}), 500
    
    acr_id = response['acr_id']

    # 2. Save metadata and acr_id to local DB
    db = get_db()
    try:
        cursor = db.cursor()
        cursor.execute(
            """
            INSERT INTO songs (title, artist, album, year, genre, duration, country, language, recordLabel, composer, artworkUrl, dateAdded, acr_id)
            VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
            """,
            (
                data.get('title'), data.get('artist'),
                data.get('album'), data.get('year'), data.get('genre'),
                data.get('duration'), data.get('country'), data.get('language'),
                data.get('recordLabel'), data.get('composer'), data.get('artworkUrl'),
                time.strftime("%Y-%m-%dT%H:%M:%SZ", time.gmtime()),
                acr_id
            )
        )
        song_id = cursor.lastrowid
        db.commit()

        new_song_row = db.execute('SELECT * FROM songs WHERE id = ?', (song_id,)).fetchone()
        print(f"Added song '{data.get('title')}' to local DB and ACRCloud (acr_id: {acr_id})")
        return jsonify(dict_from_row(new_song_row)), 201

    except sqlite3.IntegrityError:
        # This happens if acr_id is not unique, meaning song is already in DB
        db.rollback()
        # We should also delete the just-uploaded file from ACRCloud to avoid orphans
        acr_manager.delete_song(acr_id)
        print(f"Song with acr_id {acr_id} already exists. Rolled back.")
        return jsonify({"error": "This song already exists in the database."}), 409
    except sqlite3.Error as e:
        db.rollback()
        print(f"Database error: {e}")
        return jsonify({"error": "A database error occurred."}), 500

@app.route('/api/songs/<int:song_id>', methods=['PUT'])
def update_song(song_id):
    """Updates a song's metadata. Does not change the audio/fingerprints."""
    db = get_db()
    if not db.execute('SELECT id FROM songs WHERE id = ?', (song_id,)).fetchone():
        return jsonify({"error": "Song not found."}), 404

    data = request.get_json()
    if not data:
        return jsonify({"error": "No update data provided."}), 400

    # Build the update query dynamically to only update provided fields
    fields = []
    values = []
    for key in ['title', 'artist', 'album', 'year', 'genre', 'duration', 'country', 'language', 'recordLabel', 'composer', 'artworkUrl']:
        if key in data:
            fields.append(f"{key} = ?")
            values.append(data[key])

    if not fields:
        return jsonify({"error": "No valid fields to update."}), 400

    values.append(song_id)
    query = f"UPDATE songs SET {', '.join(fields)} WHERE id = ?"

    try:
        db.execute(query, tuple(values))
        db.commit()
        updated_song_row = db.execute('SELECT * FROM songs WHERE id = ?', (song_id,)).fetchone()
        print(f"Updated metadata for song: '{updated_song_row['title']}' (ID: {song_id})")
        return jsonify(dict_from_row(updated_song_row)), 200
    except sqlite3.Error as e:
        db.rollback()
        print(f"Database error on update: {e}")
        return jsonify({"error": "A database error occurred during update."}), 500

@app.route('/api/songs/<int:song_id>', methods=['DELETE'])
def delete_song(song_id):
    """Deletes a song and its associated fingerprints from the database."""
    db = get_db()
    song = db.execute('SELECT title, acr_id FROM songs WHERE id = ?', (song_id,)).fetchone()
    if not song:
        return jsonify({"error": "Song not found."}), 404

    # 1. Delete from ACRCloud
    if song['acr_id']:
        response, status_code = acr_manager.delete_song(song['acr_id'])
        if status_code not in [200, 204]:
             # Log the error but proceed to delete from local DB anyway
            print(f"Warning: Failed to delete song {song['acr_id']} from ACRCloud. Response: {response}")

    # 2. Delete from local DB
    try:
        db.execute('DELETE FROM songs WHERE id = ?', (song_id,))
        db.commit()
        print(f"Deleted song: '{song['title']}' (ID: {song_id}) from local DB and ACRCloud.")
        return jsonify({"success": True, "message": f"Song ID {song_id} deleted."}), 200
    except sqlite3.Error as e:
        db.rollback()
        print(f"Database error on delete: {e}")
        return jsonify({"error": "A database error occurred during deletion."}), 500

@app.route('/api/recognize-file', methods=['POST'])
def recognize_audio_file():
    """Recognition Workflow: Identifies an audio snippet."""
    if 'audioFile' not in request.files:
        return jsonify({"error": "No audio file uploaded."}), 400
    
    file = request.files['audioFile']
    start_time = time.time()
    
    # 1. Recognize using ACRCloud
    response, status_code = acr_manager.recognize_song(file)
    processing_time = int((time.time() - start_time) * 1000)

    if status_code != 200 or response['status']['code'] != 0:
        message = response.get('status', {}).get('msg', 'Recognition failed')
        return jsonify({"success": False, "matches": [], "processingTime": processing_time, "message": message})

    # 2. Process matches from ACRCloud response
    metadata = response.get('metadata', {})
    matches = []
    db = get_db()

    # The primary match is usually in `metadata['music']`
    if 'music' in metadata and metadata['music']:
        for match_data in metadata['music']:
            title = match_data.get('title')
            artists = [artist['name'] for artist in match_data.get('artists', [])]
            artist_name = ", ".join(artists)
            
            # Try to find this song in our local database by title and artist
            song_row = db.execute(
                'SELECT * FROM songs WHERE title LIKE ? AND artist LIKE ?', 
                (f'%{title}%', f'%{artist_name}%')
            ).fetchone()

            if song_row:
                # We found a match in our DB! Use our metadata.
                match_song = dict_from_row(song_row)
            else:
                # Song not in our DB, use metadata from ACRCloud
                match_song = {
                    'title': title,
                    'artist': artist_name,
                    'album': match_data.get('album', {}).get('name'),
                    'year': match_data.get('release_date', 'N/A').split('-')[0]
                }
            
            confidence = match_data.get('score', 100) / 100.0
            offset = match_data.get('sample_begin_time_offset_ms', 0) / 1000.0
            matches.append({"song": match_song, "confidence": confidence, "offset": offset})

    if not matches:
        return jsonify({"success": False, "matches": [], "processingTime": processing_time, "message": "No match found."})

    return jsonify({
        "success": True,
        "matches": matches,
        "processingTime": processing_time
    })

# --- Placeholder Endpoints to match frontend ---
@app.route('/api/train-folder', methods=['POST'])
def train_folder():
    return jsonify({"message": "This feature is not implemented in the Python server.", "totalSongs": 0, "totalFingerprints": 0}), 501

@app.route('/api/export/database', methods=['GET'])
def export_db():
    return jsonify({"error": "Not Implemented"}), 501

@app.route('/api/import/database', methods=['POST'])
def import_db():
    return jsonify({"error": "Not Implemented"}), 501

@app.route('/api/database/<action>', methods=['POST', 'GET'])
def database_tools(action):
    return jsonify({"message": f"Action '{action}' is not implemented."}), 501

@app.route('/api/analytics/<action>', methods=['GET', 'DELETE'])
def analytics_tools(action):
    return jsonify({"error": "Not Implemented"}), 501


# --- Server Start ---
if __name__ == '__main__':
    init_db() # Ensure the database and tables exist before running the app
    app.run(port=3000, debug=True)