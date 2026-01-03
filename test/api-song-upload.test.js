const request = require('supertest');
const fs = require('fs');
const path = require('path');
const app = require('../server'); // Assuming server.js exports the Express app

describe('Song API Upload and Retrieval', () => {
  let createdSongId = null;

  it('should upload a new song with audio file', async () => {
    // Use relative path inside project for test audio file
    const audioFilePath = path.resolve(__dirname, 'test-audio.mp3');
    if (!fs.existsSync(audioFilePath)) {
      console.warn('Test audio file not found at', audioFilePath);
      return;
    }
    const audioBuffer = fs.readFileSync(audioFilePath);

    const response = await request(app)
      .post('/api/songs')
      .field('title', 'Blinding Lights')
      .field('artist', 'The Weeknd')
      .attach('audioFile', audioBuffer, 'BlindingLights.mp3')
      .expect(201);

    expect(response.body).toHaveProperty('_id');
    expect(response.body.title).toBe('Blinding Lights');
    expect(response.body.artist).toBe('The Weeknd');
    createdSongId = response.body._id;
  });

  it('should retrieve the uploaded song by ID', async () => {
    if (!createdSongId) {
      return;
    }
    const response = await request(app)
      .get(`/api/songs/${createdSongId}`)
      .expect(200);

    expect(response.body).toHaveProperty('title', 'Blinding Lights');
    expect(response.body).toHaveProperty('artist', 'The Weeknd');
  });

  it('should delete the uploaded song', async () => {
    if (!createdSongId) {
      return;
    }
    await request(app)
      .delete(`/api/songs/${createdSongId}`)
      .expect(200);
  });
});
