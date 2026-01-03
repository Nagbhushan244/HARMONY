document.addEventListener('DOMContentLoaded', () => {
    // --- State Management ---
    const state = {
        currentSection: 'recognition-section',
        isRecording: false,
        audioContext: null,
        analyser: null,
        mediaStream: null,
        mediaRecorder: null,
        audioSource: null, // To hold the source for either mic or file
        recordedChunks: [],
        animationFrameId: null,
        recordingStartTime: 0,
        songs: [], // Cache for fetched songs
        editingSongId: null, // ID of the song being edited
        recognitionQueue: [], // For the recognition queue UI
    };

    // --- DOM Element Selectors ---
    const DOMElements = {
        // Navigation
        navButtons: document.querySelectorAll('.nav-btn'),
        sections: document.querySelectorAll('.section'),
        // Theme
        themeToggle: document.getElementById('theme-toggle'),
        // Dashboard Stats
        totalSongs: document.getElementById('total-songs'),
        totalFingerprints: document.getElementById('total-fingerprints'),
        recognitionAccuracy: document.getElementById('recognition-accuracy'),
        avgProcessing: document.getElementById('avg-processing'),
        // Recognition Section
        recordBtn: document.getElementById('record-btn'),
        fileInput: document.getElementById('file-input'),
        fileInfo: document.getElementById('file-info'),
        statusIndicator: document.getElementById('status-indicator'),
        algorithmStep: document.getElementById('algorithm-step'),
        resultsSection: document.getElementById('results-section'),
        matchResults: document.getElementById('match-results'),
        // Real-time UI
        recordDuration: document.getElementById('record-duration'),
        recordingIndicator: document.getElementById('recording-indicator'),
        audioLevel: document.getElementById('audio-level').querySelector('.level-bar'),
        levelValue: document.getElementById('level-value'),
        // Canvases & Overlays
        waveformCanvas: document.getElementById('waveform-canvas'),
        spectrogramCanvas: document.getElementById('spectrogram-canvas'),
        constellationCanvas: document.getElementById('constellation-canvas'),
        hashCanvas: document.getElementById('hash-canvas'),
        waveformOverlay: document.getElementById('waveform-overlay'),
        spectrogramOverlay: document.getElementById('spectrogram-overlay'),
        constellationOverlay: document.getElementById('constellation-overlay'),
        hashOverlay: document.getElementById('hash-overlay'),
        peakCount: document.getElementById('peak-count'),
        hashCount: document.getElementById('hash-count'),
        // Song Management
        songsContainer: document.getElementById('songs-container'),
        bulkAddBtn: document.getElementById('bulk-add-btn'),
        addSongBtn: document.getElementById('add-song-btn'),
        trainFolderBtn: document.getElementById('train-folder-btn'),
        searchSongs: document.getElementById('search-songs'),
        clearSearch: document.getElementById('clear-search'),
        genreFilter: document.getElementById('genre-filter'),
        sortSongs: document.getElementById('sort-songs'),
        // Song Modal
        songModal: document.getElementById('song-modal'),
        songAudioInput: document.getElementById('song-audio'),
        closeModal: document.getElementById('close-modal'),
        cancelSong: document.getElementById('cancel-song'),
        songForm: document.getElementById('song-form'),
        modalTitle: document.getElementById('modal-title'),
    };
    // Add missing DOM elements for new functionality
    Object.assign(DOMElements, {
        // Advanced Settings
        toggleSettingsBtn: document.getElementById('toggle-settings'),
        settingsBody: document.getElementById('settings-body'),
        settingsTabs: document.querySelectorAll('.settings-tab'),
        settingsTabContents: document.querySelectorAll('.settings-tab-content'),
        saveSettingsBtn: document.getElementById('save-settings'),
        resetSettingsBtn: document.getElementById('reset-settings'),
        peakThresholdSlider: document.getElementById('peak-threshold'),
        thresholdValue: document.getElementById('threshold-value'),
        fanOutSlider: document.getElementById('fan-out'),
        fanoutValue: document.getElementById('fanout-value'),
        confidenceSlider: document.getElementById('confidence-threshold'),
        confidenceValue: document.getElementById('confidence-value'),
        // Recognition Actions
        fullscreenVizBtn: document.getElementById('fullscreen-viz'),
        exportVizBtn: document.getElementById('export-viz'),
        saveResultsBtn: document.getElementById('save-results'),
        clearCompletedBtn: document.getElementById('clear-completed'),
        recognitionQueue: document.getElementById('recognition-queue'),
        emergencyStopBtn: document.getElementById('emergency-stop'),
        // Database Tools
        exportDbBtn: document.getElementById('export-db'),
        importFile: document.getElementById('import-file'),
        importPreview: document.getElementById('import-preview'),
        dbToolButtons: document.querySelectorAll('#optimize-db, #rebuild-index, #cleanup-db, #refresh-stats'),
        // Analytics
        analyticsButtons: document.querySelectorAll('#clear-history, #export-history'),
    });

    // --- API Configuration ---
    const API_BASE_URL = 'http://localhost:3000/api';
    const apiClient = axios.create({
        baseURL: API_BASE_URL,
    });

    // --- UI Logic ---

    // Placeholder for unimplemented features
    const showNotImplemented = (feature) => {
        alert(`'${feature}' functionality is not yet implemented.`);
        console.log(`Placeholder action for: ${feature}`);
    };

    // Theme Toggler
    const initTheme = () => {
        const isDarkMode = localStorage.getItem('darkMode') === 'true';
        document.body.classList.toggle('dark-mode', isDarkMode);
        DOMElements.themeToggle.textContent = isDarkMode ? '☀️ Light Mode' : '🌙 Dark Mode';
    };

    const toggleTheme = () => {
        const isDarkMode = document.body.classList.toggle('dark-mode');
        localStorage.setItem('darkMode', isDarkMode);
        DOMElements.themeToggle.textContent = isDarkMode ? '☀️ Light Mode' : '🌙 Dark Mode';
    };

    // Navigation
    const switchSection = (targetSectionId) => {
        DOMElements.sections.forEach(section => {
            section.classList.toggle('active', section.id === targetSectionId);
        });
        DOMElements.navButtons.forEach(button => {
            const navId = `nav-${targetSectionId.split('-')[0]}`;
            button.classList.toggle('active', button.id === navId);
            button.classList.toggle('btn--primary', button.id === navId);
            button.classList.toggle('btn--secondary', button.id !== navId);
        });
        state.currentSection = targetSectionId;

        if (targetSectionId === 'manage-section') {
            fetchAndRenderSongs();
        }
    };

    // Update Status Indicator
    const updateStatus = (text, type = 'info') => {
        DOMElements.statusIndicator.textContent = text;
        DOMElements.statusIndicator.className = `status status--${type}`;
    };

    // --- Data Fetching & Rendering ---

    const fetchDashboardStats = async () => {
        try {
            const response = await apiClient.get('/stats');
            const stats = response.data;
            DOMElements.totalSongs.textContent = stats.totalSongs;
            DOMElements.totalFingerprints.textContent = stats.totalFingerprints.toLocaleString();
            DOMElements.recognitionAccuracy.textContent = stats.recognitionAccuracy;
            DOMElements.avgProcessing.textContent = stats.avgProcessing;
        } catch (error) {
            console.error('Failed to fetch dashboard stats:', error);
        }
    };

    const renderSongs = (songsToRender) => {
        DOMElements.songsContainer.innerHTML = songsToRender.length > 0
            ? songsToRender.map(song => `
                <div class="song-card card">
                    <div class="card__body">
                        <div class="song-info">
                            <div class="song-artwork">🎵</div>
                            <div class="song-details">
                                <div class="song-title">${song.title}</div>
                                <div class="song-artist">${song.artist}</div>
                                <div class="song-meta">${song.album || ''} - ${song.year || ''}</div>
                            </div>
                        </div>
                        <div class="song-actions">
                            <button class="btn btn--outline btn--sm btn-edit" data-id="${song.id}">Edit</button>
                            <button class="btn btn--danger btn--sm btn-delete" data-id="${song.id}">Delete</button>
                        </div>
                    </div>
                </div>
            `).join('')
            : '<p>No songs match your search and filter criteria.</p>';
    };

    const applyFiltersAndRender = () => {
        let filteredSongs = [...state.songs];

        // 1. Filter by search term
        const searchTerm = DOMElements.searchSongs.value.toLowerCase().trim();
        if (searchTerm) {
            filteredSongs = filteredSongs.filter(song =>
                (song.title || '').toLowerCase().includes(searchTerm) ||
                (song.artist || '').toLowerCase().includes(searchTerm) ||
                (song.album || '').toLowerCase().includes(searchTerm)
            );
        }

        // 2. Filter by genre
        const genre = DOMElements.genreFilter.value;
        if (genre) {
            filteredSongs = filteredSongs.filter(song => song.genre === genre);
        }

        // 3. Sort
        const sortBy = DOMElements.sortSongs.value;
        filteredSongs.sort((a, b) => {
            switch (sortBy) {
                case 'title': return (a.title || '').localeCompare(b.title || '');
                case 'artist': return (a.artist || '').localeCompare(b.artist || '');
                case 'year': return (b.year || 0) - (a.year || 0); // Descending
                case 'dateAdded': return new Date(b.dateAdded) - new Date(a.dateAdded); // Most recent first
                default: return 0;
            }
        });

        renderSongs(filteredSongs);
    };

    const fetchAndRenderSongs = async () => {
        try {
            const response = await apiClient.get('/songs');
            state.songs = response.data; // Cache the songs
            applyFiltersAndRender(); // Apply default filters/sort and render
        } catch (error) {
            console.error('Failed to fetch songs:', error);
            DOMElements.songsContainer.innerHTML = '<p class="error">Could not load songs.</p>';
        }
    };

    // --- Recognition Logic ---

    /**
     * Takes an audio file (from upload or recording) and sends it to the backend for recognition.
     * @param {File} file The audio file to recognize.
     */
    const recognizeAudioFile = async (file) => {
        if (!file) return; 

        const queueItemId = `queue-${Date.now()}`;
        addToQueue(queueItemId, file.name);

        DOMElements.resultsSection.classList.add('hidden');
        DOMElements.matchResults.innerHTML = '';

        // Collect advanced settings
        const advancedSettings = {
            peakThreshold: DOMElements.peakThresholdSlider.value,
            fanOut: DOMElements.fanOutSlider.value,
            // Add other settings as they are implemented in the backend
        };

        // For this demo, we'll just log them. In a real app, you'd pass them.
        console.log('Using advanced settings for recognition:', advancedSettings);

        // We will now use the queue item for status updates
        // updateStatus('Uploading and processing...', 'processing');
        DOMElements.algorithmStep.textContent = `Processing "${file.name}"...`;

        const formData = new FormData();
        formData.append('audioFile', file);

        try {
            // This single endpoint handles both uploads and recordings
            const response = await apiClient.post('/recognize-file', formData, {
                headers: { 'Content-Type': 'multipart/form-data' }
            });

            const { success, matches, processingTime } = response.data;
            DOMElements.algorithmStep.textContent = `Recognition complete in ${processingTime}ms.`;

            updateQueueItem(queueItemId, success ? 'success' : 'failed', success ? 'Match Found' : 'No Match');

            if (success && matches.length > 0) {
                updateStatus(`${matches.length} match(es) found!`, 'success');
                renderMatchResults(matches);
            } else {
                const message = response.data.message || 'No match found.';
                updateStatus(message, 'warning');
                DOMElements.algorithmStep.textContent = message;
                renderNoMatch(message);
            }
        } catch (error) {
            console.error('Recognition failed:', error);
            const errorMessage = error.response?.data?.error || 'Server error';
            updateQueueItem(queueItemId, 'failed', errorMessage);
            updateStatus('Recognition failed. See console for details.', 'danger');
            DOMElements.algorithmStep.textContent = errorMessage;
            renderNoMatch(errorMessage);
        }
    };

    const handleFileUpload = async (event) => {
        const file = event.target.files[0];
        if (file) {
            DOMElements.fileInfo.textContent = `Selected: ${file.name} (${(file.size / 1024 / 1024).toFixed(2)} MB)`;
            DOMElements.fileInfo.classList.remove('hidden');
            
            // New: Process and visualize the uploaded file
            processAndVisualizeFile(file);

            recognizeAudioFile(file);
            // Reset file input to allow re-uploading the same file
            event.target.value = '';
        }
    };

    /**
     * Processes an uploaded audio file for visualization.
     * @param {File} file The audio file to visualize.
     */
    const processAndVisualizeFile = async (file) => {
        if (state.audioContext) {
            state.audioContext.close();
        }
        if (state.animationFrameId) {
            cancelAnimationFrame(state.animationFrameId);
        }

        state.audioContext = new (window.AudioContext || window.webkitAudioContext)();
        state.analyser = state.audioContext.createAnalyser();
        state.analyser.fftSize = 2048;

        const arrayBuffer = await file.arrayBuffer();
        const audioBuffer = await state.audioContext.decodeAudioData(arrayBuffer);

        state.audioSource = state.audioContext.createBufferSource();
        state.audioSource.buffer = audioBuffer;

        state.audioSource.connect(state.analyser);
        state.analyser.connect(state.audioContext.destination); // Play the audio
        state.audioSource.start(0);

        [DOMElements.waveformOverlay, DOMElements.spectrogramOverlay, DOMElements.constellationOverlay, DOMElements.hashOverlay].forEach(o => o.classList.add('hidden'));
        
        // A flag to stop visualization when the file ends
        state.isVisualizingFile = true; 
        visualize();

        state.audioSource.onended = () => state.isVisualizingFile = false;
    };

    const renderMatchResults = (matches) => {
        DOMElements.resultsSection.classList.remove('hidden');
        DOMElements.matchResults.innerHTML = matches.map(match => `
            <div class="match-card">
                <div class="match-artwork">🎵</div>
                <div class="match-details">
                    <div class="match-title">${match.song.title}</div>
                    <div class="match-artist">${match.song.artist}</div>
                    <div class="match-album">${match.song.album || 'Unknown Album'}</div>
                </div>
                <div class="match-stats">
                    <div class="stat-item">
                        <div class="stat-value">${(match.confidence * 100).toFixed(1)}%</div>
                        <div class="stat-label">Confidence</div>
                    </div>
                    <div class="stat-item">
                        <div class="stat-value">${match.offset}s</div>
                        <div class="stat-label">Offset</div>
                    </div>
                </div>
            </div>
        `).join('');
    };

    const renderNoMatch = (message = 'We could not identify this song. Please try a longer or clearer sample.') => {
        DOMElements.resultsSection.classList.remove('hidden');
        DOMElements.matchResults.innerHTML = `<div class="no-match">${message}</div>`;
    };

    // --- Recognition Queue Logic ---

    const renderQueue = () => {
        if (state.recognitionQueue.length === 0) {
            DOMElements.recognitionQueue.innerHTML = '<div class="queue-empty">The recognition queue is empty.</div>';
            return;
        }

        DOMElements.recognitionQueue.innerHTML = state.recognitionQueue.map(item => {
            const statusClass = `queue-item--${item.status}`;
            const iconMap = {
                processing: '🔄',
                success: '✅',
                failed: '❌',
            };
            return `
                <div class="queue-item ${statusClass}" id="${item.id}">
                    <div class="queue-item-icon">${iconMap[item.status]}</div>
                    <div class="queue-item-details">
                        <div class="queue-item-name" title="${item.name}">${item.name}</div>
                        <div class="queue-item-status">${item.message}</div>
                    </div>
                </div>
            `;
        }).join('');
    };

    const addToQueue = (id, name) => {
        state.recognitionQueue.unshift({
            id,
            name,
            status: 'processing',
            message: 'In queue...'
        });
        renderQueue();
    };

    const updateQueueItem = (id, status, message) => {
        const item = state.recognitionQueue.find(item => item.id === id);
        if (item) {
            item.status = status;
            item.message = message;
        }
        renderQueue();
    };

    const clearCompletedFromQueue = () => {
        state.recognitionQueue = state.recognitionQueue.filter(item => item.status === 'processing');
        renderQueue();
    };

    const emergencyStop = () => {
        if (state.isRecording) {
            stopRecording();
        }
        // In a real-world scenario, you would also send cancellation requests to the server
        // for any 'processing' items in the queue.
        state.recognitionQueue = [];
        renderQueue();
        updateStatus('All tasks stopped.', 'danger');
    };

    // --- Song Management Modal Logic ---
    const showSongModal = (song = null) => {
        DOMElements.songForm.reset();
        const audioTab = DOMElements.songForm.querySelector('[data-tab="audio"]');
        const audioContent = document.getElementById('audio-info');
        const basicTab = DOMElements.songForm.querySelector('[data-tab="basic"]');

        // Reset tabs to default state
        DOMElements.songForm.querySelectorAll('.form-tab').forEach(t => t.classList.remove('active'));
        DOMElements.songForm.querySelectorAll('.form-tab-content').forEach(c => c.classList.remove('active'));
        basicTab.classList.add('active');
        document.getElementById('basic-info').classList.add('active');

        if (song) { // --- EDIT MODE ---
            state.editingSongId = song.id;
            DOMElements.modalTitle.textContent = 'Edit Song';

            // Populate form fields from the song object
            Object.keys(song).forEach(key => {
                // Handle key mismatches between song object and form ID
                let formKey = key;
                if (key === 'recordLabel') formKey = 'label';
                if (key === 'artworkUrl') formKey = 'artwork';

                const input = DOMElements.songForm.querySelector(`#song-${formKey}`);
                if (input) {
                    input.value = song[key] || '';
                }
            });

            // Hide the audio file tab for editing, as we don't change the fingerprint
            audioTab.style.display = 'none';

        } else { // --- ADD MODE ---
            state.editingSongId = null;
            DOMElements.modalTitle.textContent = 'Add New Song';
            audioTab.style.display = 'block'; // Ensure audio tab is visible
        }

        DOMElements.songModal.classList.remove('hidden');
    };
    
    const hideSongModal = () => {
        DOMElements.songModal.classList.add('hidden');
        state.editingSongId = null; // Clear editing state on close
    };

    const handleSongFormSubmit = async (event) => {
        event.preventDefault();
        const form = event.target;
        const formData = new FormData(form);

        if (state.editingSongId) { // --- EDIT LOGIC ---
            const songData = Object.fromEntries(formData.entries());
            delete songData.audioFile; // We don't send the audio file on edit

            if (!songData.title || !songData.artist) {
                alert('Title and Artist are required.');
                return;
            }

            try {
                await apiClient.put(`/songs/${state.editingSongId}`, songData);
                hideSongModal();
                fetchAndRenderSongs(); // Refresh the list with updated data
            } catch (error) {
                console.error(`Failed to update song ${state.editingSongId}:`, error);
                alert(`Could not update song: ${error.response?.data?.error || 'Server error'}`);
            }

        } else { // --- ADD LOGIC ---
            if (!formData.get('title') || !formData.get('artist')) {
                alert('Title and Artist are required.');
                return;
            }
            if (!DOMElements.songAudioInput.files[0]) {
                alert('An audio file is required for fingerprinting.');
                return;
            }

            try {
                await apiClient.post('/songs', formData);
                hideSongModal();
                fetchAndRenderSongs();
                fetchDashboardStats();
            } catch (error) {
                console.error('Failed to save song:', error);
                alert(`Could not save song: ${error.response?.data?.error || 'Server error'}`);
            }
        }
    };
    
    const handleSongActions = async (event) => {
        const target = event.target;
        if (target.classList.contains('btn-delete')) {
            const songCard = event.target.closest('.song-card');
            const songId = event.target.dataset.id;
            const songTitle = songCard.querySelector('.song-title').textContent;
    
            if (confirm(`Are you sure you want to delete "${songTitle}"? This action cannot be undone.`)) {
                try {
                    await apiClient.delete(`/songs/${songId}`);
                    songCard.style.transition = 'opacity 0.3s ease-out, transform 0.3s ease-out, max-height 0.3s ease-out';
                    songCard.style.opacity = '0';
                    songCard.style.transform = 'scale(0.95)';
                    
                    setTimeout(() => {
                        fetchAndRenderSongs(); // Re-render the list
                        fetchDashboardStats(); // Update dashboard counts
                    }, 300);
    
                } catch (error) {
                    console.error(`Failed to delete song ${songId}:`, error);
                    alert('Could not delete the song. Please check the console for details.');
                }
            }
        } else if (target.classList.contains('btn-edit')) {
            const songId = target.dataset.id;
            const songToEdit = state.songs.find(s => s.id == songId);
            if (songToEdit) {
                showSongModal(songToEdit);
            }
        }
    };

    const handleTrainFolderClick = async () => {
        if (confirm('This will train songs from the "trained_songs" folder on the server. Proceed?')) {
            try {
                updateStatus('Training songs from folder...', 'processing');
                const response = await apiClient.post('/train-folder');
                const { message, totalSongs, totalFingerprints } = response.data;
                alert(message);
                updateStatus(`Trained ${totalSongs} songs with ${totalFingerprints} fingerprints`, 'success');
                fetchDashboardStats();
                fetchAndRenderSongs();
            } catch (error) {
                console.error('Training failed:', error);
                updateStatus('Training failed', 'danger');
                alert('Failed to train songs from folder');
            }
        }
    };

    const handleBulkAddClick = () => {
        const fileInput = document.createElement('input');
        fileInput.type = 'file';
        fileInput.multiple = true;
        fileInput.accept = 'audio/*,.mp3,.wav,.m4a,.aac,.flac';
        fileInput.style.display = 'none';

        fileInput.addEventListener('change', (event) => {
            if (event.target.files.length > 0) {
                processBulkUpload(event.target.files);
            }
            document.body.removeChild(fileInput); // Clean up the temporary input
        });

        document.body.appendChild(fileInput);
        fileInput.click();
    };

    const processBulkUpload = async (files) => {
        const progressSection = document.getElementById('bulk-upload-progress-section');
        const summaryEl = document.getElementById('bulk-upload-summary');
        const listEl = document.getElementById('bulk-upload-list');

        progressSection.classList.remove('hidden');
        listEl.innerHTML = '';

        let successCount = 0;
        let failCount = 0;
        const total = files.length;

        for (let i = 0; i < total; i++) {
            const file = files[i];
            const itemId = `bulk-item-${i}`;
            
            summaryEl.textContent = `Uploading ${i + 1} of ${total}... (${successCount} Succeeded, ${failCount} Failed)`;

            const listItem = document.createElement('div');
            listItem.id = itemId;
            listItem.className = 'bulk-item';
            listItem.innerHTML = `
                <span class="bulk-item-status bulk-item-status--processing">🔄</span>
                <span class="bulk-item-name" title="${file.name}">${file.name}</span>
                <span class="bulk-item-message">Uploading...</span>
            `;
            listEl.appendChild(listItem);

            let [artist, title] = file.name.replace(/\.[^/.]+$/, "").split(' - ');
            if (!title) {
                title = artist || 'Unknown Title';
                artist = 'Unknown Artist';
            }

            const formData = new FormData();
            formData.append('title', title.trim());
            formData.append('artist', artist.trim());
            formData.append('audioFile', file);

            try {
                await apiClient.post('/songs', formData);
                successCount++;
                document.getElementById(itemId).innerHTML = `<span class="bulk-item-status bulk-item-status--success">✅</span><span class="bulk-item-name" title="${file.name}">${file.name}</span><span class="bulk-item-message">Success</span>`;
            } catch (error) {
                failCount++;
                document.getElementById(itemId).innerHTML = `<span class="bulk-item-status bulk-item-status--failed">❌</span><span class="bulk-item-name" title="${file.name}">${file.name}</span><span class="bulk-item-message">${error.response?.data?.error || 'Upload failed'}</span>`;
                console.error(`Failed to upload ${file.name}:`, error);
            }
        }

        summaryEl.textContent = `Bulk upload complete. ${successCount} succeeded, ${failCount} failed.`;
        fetchAndRenderSongs();
        fetchDashboardStats();
    };

    // --- Real-time Audio Recording & Visualization ---

    const handleRecordClick = async () => {
        if (state.isRecording) {
            stopRecording();
        } else {
            await startRecording();
        }
    };

    const startRecording = async () => {
        try {
            // 1. Get microphone access
            state.mediaStream = await navigator.mediaDevices.getUserMedia({ audio: true, video: false });
            updateStatus('Recording...', 'processing');
            DOMElements.recordBtn.querySelector('.btn-text').textContent = 'Stop Recording';
            DOMElements.recordingIndicator.classList.add('active');
            [DOMElements.waveformOverlay, DOMElements.spectrogramOverlay, DOMElements.constellationOverlay, DOMElements.hashOverlay].forEach(o => o.classList.add('hidden'));

            // 2. Setup Web Audio API nodes
            state.audioContext = new (window.AudioContext || window.webkitAudioContext)();
            state.analyser = state.audioContext.createAnalyser();
            state.analyser.fftSize = 2048;
            const source = state.audioContext.createMediaStreamSource(state.mediaStream);
            source.connect(state.analyser);

            // 3. Setup MediaRecorder to capture audio
            state.recordedChunks = [];
            state.mediaRecorder = new MediaRecorder(state.mediaStream);
            state.mediaRecorder.ondataavailable = (event) => {
                if (event.data.size > 0) state.recordedChunks.push(event.data);
            };
            state.mediaRecorder.onstop = () => {
                const audioBlob = new Blob(state.recordedChunks, { type: 'audio/webm' });
                const audioFile = new File([audioBlob], "live_recording.webm", { type: 'audio/webm' });
                recognizeAudioFile(audioFile);
            };

            // 4. Start everything
            state.mediaRecorder.start();
            state.isRecording = true;
            state.recordingStartTime = Date.now();
            visualize(); // Start the animation loop

        } catch (err) {
            console.error('Error accessing microphone:', err);
            updateStatus('Microphone access denied.', 'danger');
        }
    };

    const stopRecording = () => {
        if (!state.isRecording) return;

        state.mediaRecorder.stop(); // This triggers the 'onstop' event handler
        state.mediaStream.getTracks().forEach(track => track.stop()); // Release microphone
        state.audioContext.close();
        cancelAnimationFrame(state.animationFrameId);

        state.isRecording = false;
        updateStatus('Processing recording...', 'info');
        DOMElements.recordBtn.querySelector('.btn-text').textContent = 'Start Recording';
        DOMElements.recordingIndicator.classList.remove('active');
    };

    const visualize = () => {
        if (!state.isRecording && !state.isVisualizingFile) return;

        const bufferLength = state.analyser.frequencyBinCount;
        const timeDomainData = new Uint8Array(bufferLength);
        const frequencyData = new Uint8Array(bufferLength);

        state.analyser.getByteTimeDomainData(timeDomainData);
        state.analyser.getByteFrequencyData(frequencyData);

        drawWaveform(timeDomainData, bufferLength);
        drawSpectrogram(frequencyData, bufferLength);
        drawSimulatedAnalysis(); // For constellation and hash canvases
        
        if (state.isRecording) {
            updateRecordingUI(timeDomainData);
        }

        state.animationFrameId = requestAnimationFrame(visualize);
    };

    const drawWaveform = (data, bufferLength) => {
        const canvas = DOMElements.waveformCanvas;
        const ctx = canvas.getContext('2d');
        ctx.fillStyle = 'rgba(20, 22, 28, 1)'; // Match dark mode background
        ctx.fillRect(0, 0, canvas.width, canvas.height);
        ctx.lineWidth = 2;
        ctx.strokeStyle = '#4A90E2';
        ctx.beginPath();

        const sliceWidth = canvas.width * 1.0 / bufferLength;
        let x = 0;

        for (let i = 0; i < bufferLength; i++) {
            const v = data[i] / 128.0;
            const y = v * canvas.height / 2;
            if (i === 0) {
                ctx.moveTo(x, y);
            } else {
                ctx.lineTo(x, y);
            }
            x += sliceWidth;
        }
        ctx.lineTo(canvas.width, canvas.height / 2);
        ctx.stroke();
    };

    const drawSpectrogram = (data, bufferLength) => {
        const canvas = DOMElements.spectrogramCanvas;
        const ctx = canvas.getContext('2d');
        const tempCanvas = ctx.getImageData(1, 0, canvas.width - 1, canvas.height);
        ctx.putImageData(tempCanvas, 0, 0);

        for (let i = 0; i < canvas.height; i++) {
            const freqIndex = Math.floor((1 - (i / canvas.height)) * bufferLength);
            const value = data[freqIndex];
            const hue = 240 - (value / 255) * 240; // Blue to Red
            ctx.fillStyle = `hsl(${hue}, 100%, 50%)`;
            ctx.fillRect(canvas.width - 1, i, 1, 1);
        }
    };

    const drawSimulatedAnalysis = () => {
        // This function provides a visual representation without doing heavy JS processing
        const peakCtx = DOMElements.constellationCanvas.getContext('2d');
        const hashCtx = DOMElements.hashCanvas.getContext('2d');

        // Fade out old points
        peakCtx.fillStyle = 'rgba(20, 22, 28, 0.1)';
        hashCtx.fillStyle = 'rgba(20, 22, 28, 0.1)';
        peakCtx.fillRect(0, 0, peakCtx.canvas.width, peakCtx.canvas.height);
        hashCtx.fillRect(0, 0, hashCtx.canvas.width, hashCtx.canvas.height);

        // Draw a few new "peaks" and "hashes"
        if (Math.random() > 0.5) {
            peakCtx.fillStyle = '#FFD700'; // Gold
            const x = Math.random() * peakCtx.canvas.width;
            const y = Math.random() * peakCtx.canvas.height;
            peakCtx.fillRect(x, y, 3, 3);
            DOMElements.peakCount.textContent = parseInt(DOMElements.peakCount.textContent) + 1;

            hashCtx.strokeStyle = 'rgba(255, 255, 255, 0.5)';
            hashCtx.beginPath();
            hashCtx.moveTo(x, y);
            hashCtx.lineTo(Math.random() * hashCtx.canvas.width, Math.random() * hashCtx.canvas.height);
            hashCtx.stroke();
            DOMElements.hashCount.textContent = parseInt(DOMElements.hashCount.textContent) + 1;
        }
    };

    const updateRecordingUI = (timeDomainData) => {
        // Update timer
        const elapsed = Math.floor((Date.now() - state.recordingStartTime) / 1000);
        const minutes = Math.floor(elapsed / 60).toString().padStart(2, '0');
        const seconds = (elapsed % 60).toString().padStart(2, '0');
        DOMElements.recordDuration.textContent = `${minutes}:${seconds}`;

        // Update audio level meter
        let sum = 0;
        for (const amplitude of timeDomainData) {
            sum += Math.pow((amplitude - 128) / 128, 2);
        }
        const rms = Math.sqrt(sum / timeDomainData.length);
        const level = Math.min(100, rms * 200); // Scale for better visualization
        DOMElements.audioLevel.style.width = `${level}%`;
        DOMElements.levelValue.textContent = `${Math.round(level)}%`;
    };

    // --- Advanced Settings & Other Tools Logic ---

    const updateSliderValue = (slider, display) => {
        const decimals = slider.step.includes('.') ? 2 : 0;
        display.textContent = parseFloat(slider.value).toFixed(decimals);
    };

    const handleToggleSettings = () => {
        const isHidden = DOMElements.settingsBody.classList.toggle('hidden');
        DOMElements.toggleSettingsBtn.querySelector('#settings-toggle-text').textContent = isHidden ? 'Show Advanced' : 'Hide Advanced';
    };

    const handleSaveSettings = () => {
        const settings = {
            fftSize: document.getElementById('fft-size').value,
            peakThreshold: DOMElements.peakThresholdSlider.value,
            fanOut: DOMElements.fanOutSlider.value,
            confidenceThreshold: DOMElements.confidenceSlider.value,
        };
        console.log('Saving settings:', settings);
        alert('Advanced settings saved to console. (This is a placeholder)');
    };

    const handleResetSettings = () => {
        if (confirm('Are you sure you want to reset all advanced settings to their defaults?')) {
            DOMElements.settingsBody.querySelectorAll('select, input').forEach(input => {
                input.value = input.defaultValue;
                if (input.type === 'range') {
                    input.dispatchEvent(new Event('input')); // Update slider display value
                }
            });
            alert('Advanced settings have been reset to defaults.');
        }
    };

    const handleImportDb = (event) => {
        const file = event.target.files[0];
        if (file) {
            DOMElements.importPreview.textContent = `Selected: ${file.name}`;
            DOMElements.importPreview.classList.remove('hidden');
            alert(`Ready to import ${file.name}. (This is a placeholder)`);
        }
    };

    const handleFullscreenViz = () => {
        const vizSection = document.querySelector('.visualization-section');
        if (!document.fullscreenElement) {
            if (vizSection.requestFullscreen) {
                vizSection.requestFullscreen().catch(err => {
                    alert(`Error enabling full-screen mode: ${err.message}`);
                });
            } else {
                alert('Fullscreen API is not supported by your browser.');
            }
        } else {
            if (document.exitFullscreen) {
                document.exitFullscreen();
            }
        }
    };


    // --- Event Listeners ---
    const addEventListeners = () => {
        DOMElements.themeToggle.addEventListener('click', toggleTheme);

        DOMElements.navButtons.forEach(button => {
            button.addEventListener('click', () => {
                const targetId = button.id.replace('nav-', '') + '-section';
                switchSection(targetId);
            });
        });

        DOMElements.fileInput.addEventListener('change', handleFileUpload);
        DOMElements.recordBtn.addEventListener('click', handleRecordClick);

        DOMElements.addSongBtn.addEventListener('click', () => showSongModal());
        DOMElements.trainFolderBtn.addEventListener('click', handleTrainFolderClick);
        DOMElements.closeModal.addEventListener('click', hideSongModal);
        DOMElements.cancelSong.addEventListener('click', hideSongModal);
        DOMElements.songModal.addEventListener('click', (e) => {
            if (e.target === DOMElements.songModal) hideSongModal();
        });
        DOMElements.songForm.addEventListener('submit', handleSongFormSubmit);

        // Use event delegation for song action buttons (like delete)
        DOMElements.songsContainer.addEventListener('click', handleSongActions);

        DOMElements.bulkAddBtn.addEventListener('click', handleBulkAddClick);

        // Add event listeners for filter/sort controls
        DOMElements.searchSongs.addEventListener('input', applyFiltersAndRender);
        DOMElements.clearSearch.addEventListener('click', () => {
            DOMElements.searchSongs.value = '';
            DOMElements.searchSongs.focus();
            applyFiltersAndRender();
        });
        DOMElements.genreFilter.addEventListener('change', applyFiltersAndRender);
        DOMElements.sortSongs.addEventListener('change', applyFiltersAndRender);

        // Add event listeners for the modal tabs
        const modalTabs = DOMElements.songForm.querySelectorAll('.form-tab');
        const modalTabContents = DOMElements.songForm.querySelectorAll('.form-tab-content');
        modalTabs.forEach(tab => {
            tab.addEventListener('click', () => {
                const targetId = tab.dataset.tab;

                modalTabs.forEach(t => t.classList.remove('active'));
                tab.classList.add('active');

                modalTabContents.forEach(content => {
                    content.classList.toggle('active', content.id === `${targetId}-info`);
                });
            });
        });

        // --- Wire up all the new buttons ---

        // Advanced Settings
        DOMElements.toggleSettingsBtn.addEventListener('click', handleToggleSettings);
        DOMElements.saveSettingsBtn.addEventListener('click', handleSaveSettings);
        DOMElements.resetSettingsBtn.addEventListener('click', handleResetSettings);
        DOMElements.peakThresholdSlider.addEventListener('input', () => updateSliderValue(DOMElements.peakThresholdSlider, DOMElements.thresholdValue));
        DOMElements.fanOutSlider.addEventListener('input', () => updateSliderValue(DOMElements.fanOutSlider, DOMElements.fanoutValue));
        DOMElements.confidenceSlider.addEventListener('input', () => updateSliderValue(DOMElements.confidenceSlider, DOMElements.confidenceValue));

        DOMElements.settingsTabs.forEach(tab => {
            tab.addEventListener('click', () => {
                const targetId = tab.dataset.tab;
                DOMElements.settingsTabs.forEach(t => t.classList.remove('active'));
                tab.classList.add('active');
                DOMElements.settingsTabContents.forEach(content => {
                    content.classList.toggle('active', content.id === `${targetId}-settings`);
                });
            });
        });

        // Recognition Section Actions
        DOMElements.fullscreenVizBtn.addEventListener('click', handleFullscreenViz);
        DOMElements.exportVizBtn.addEventListener('click', () => {
            const canvas = DOMElements.waveformCanvas; // Or spectrogram, etc.
            const link = document.createElement('a');
            link.download = 'visualization.png';
            link.href = canvas.toDataURL();
            link.click();
        });
        DOMElements.saveResultsBtn.addEventListener('click', () => {
            const results = DOMElements.matchResults.innerHTML;
            if (results) {
                localStorage.setItem('savedResults', results);
                alert('Results saved to local storage');
            } else {
                alert('No results to save');
            }
        });
        DOMElements.clearCompletedBtn.addEventListener('click', () => {
            DOMElements.resultsSection.classList.add('hidden');
            DOMElements.matchResults.innerHTML = '';
            updateStatus('Results cleared', 'info');
        });
        DOMElements.emergencyStopBtn.addEventListener('click', emergencyStop);

        // Database Tools
        DOMElements.exportDbBtn.addEventListener('click', async () => {
            try {
                const response = await apiClient.get('/export/database', { responseType: 'blob' });
                const url = window.URL.createObjectURL(new Blob([response.data]));
                const link = document.createElement('a');
                link.href = url;
                link.setAttribute('download', 'shazam-clone-database.json');
                document.body.appendChild(link);
                link.click();
                link.remove();
            } catch (error) {
                alert('Failed to export database');
            }
        });
        DOMElements.importFile.addEventListener('change', async (event) => {
            const file = event.target.files[0];
            if (file) {
                const formData = new FormData();
                formData.append('databaseFile', file);
                try {
                    await apiClient.post('/import/database', formData);
                    alert('Database imported successfully');
                    fetchDashboardStats();
                    fetchAndRenderSongs();
                } catch (error) {
                    alert('Failed to import database');
                }
            }
        });
        DOMElements.dbToolButtons.forEach(btn => {
            btn.addEventListener('click', async () => {
                const action = btn.id;
                try {
                    if (action === 'optimize-db') {
                        await apiClient.post('/database/optimize');
                        alert('Database optimized successfully');
                    } else if (action === 'rebuild-index') {
                        await apiClient.post('/database/optimize'); // Same as optimize for now
                        alert('Index rebuilt successfully');
                    } else if (action === 'cleanup-db') {
                        const response = await apiClient.post('/database/cleanup');
                        alert(response.data.message);
                    } else if (action === 'refresh-stats') {
                        const response = await apiClient.get('/database/stats');
                        // Update the stats display
                        const stats = response.data;
                        DOMElements.totalSongs.textContent = stats.totalSongs;
                        DOMElements.totalFingerprints.textContent = stats.totalFingerprints.toLocaleString();
                        // Update other stats if needed
                    }
                    fetchDashboardStats();
                } catch (error) {
                    alert(`Failed to ${action}`);
                }
            });
        });
        DOMElements.analyticsButtons.forEach(btn => {
            btn.addEventListener('click', async () => {
                const action = btn.id;
                try {
                    if (action === 'clear-history') {
                        if (confirm('Are you sure you want to clear all recognition history?')) {
                            await apiClient.delete('/analytics/history');
                            alert('History cleared successfully');
                        }
                    } else if (action === 'export-history') {
                        const response = await apiClient.get('/analytics/history');
                        const dataStr = JSON.stringify(response.data, null, 2);
                        const dataUri = 'data:application/json;charset=utf-8,'+ encodeURIComponent(dataStr);
                        const exportFileDefaultName = 'recognition-history.json';
                        const linkElement = document.createElement('a');
                        linkElement.setAttribute('href', dataUri);
                        linkElement.setAttribute('download', exportFileDefaultName);
                        linkElement.click();
                    }
                } catch (error) {
                    alert(`Failed to ${action}`);
                }
            });
        });
    };

    // --- Initialization ---
    const init = () => {
        console.log('Shazam Clone UI Initializing...');

        // Inject styles for dynamic elements like the bulk upload progress
        const style = document.createElement('style');
        style.textContent = `
            .bulk-upload-list {
                display: flex;
                flex-direction: column;
                gap: 0.5rem;
                max-height: 200px;
                overflow-y: auto;
                padding: 0.25rem;
            }
            .recognition-queue { display: flex; flex-direction: column; gap: 0.5rem; }
            .queue-item { display: grid; grid-template-columns: 24px 1fr; align-items: center; gap: 0.75rem; padding: 0.5rem; border-radius: 4px; background-color: var(--color-background-light); border-left: 3px solid var(--color-info); }
            .queue-item--success { border-left-color: var(--color-success); }
            .queue-item--failed { border-left-color: var(--color-danger); }
            .queue-item-icon { font-size: 1.1rem; }
            .queue-item-details { overflow: hidden; }
            .queue-item-name { white-space: nowrap; overflow: hidden; text-overflow: ellipsis; font-weight: 500; }
            .queue-item-status { font-size: 0.8rem; color: var(--color-text-secondary); }
            .queue-empty {
                text-align: center;
                padding: 1rem;
                color: var(--color-text-secondary);
                border: 2px dashed var(--color-border);
                border-radius: 8px;
            }
            .bulk-item {
                display: grid;
                grid-template-columns: 24px 1fr auto;
                align-items: center;
                gap: 0.75rem;
                padding: 0.5rem;
                border-radius: 4px;
                background-color: var(--color-background-light);
            }
            .bulk-item-status { font-size: 1.1rem; }
            .bulk-item-name { white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
            .bulk-item-message { font-size: 0.8rem; color: var(--color-text-secondary); }
        `;
        document.head.appendChild(style);

        // Inject the bulk upload progress section into the DOM
        const manageSection = document.getElementById('manage-section');
        const bulkProgressSection = document.createElement('div');
        bulkProgressSection.id = 'bulk-upload-progress-section';
        bulkProgressSection.className = 'card hidden';
        bulkProgressSection.innerHTML = `
            <div class="card__header"><h3>Bulk Upload Progress</h3><div id="bulk-upload-summary"></div></div>
            <div class="card__body"><div id="bulk-upload-list" class="bulk-upload-list"></div></div>
        `;
        const searchFiltersCard = manageSection.querySelector('.search-filters');
        searchFiltersCard.insertAdjacentElement('afterend', bulkProgressSection);

        initTheme();
        addEventListeners();
        fetchDashboardStats();
        renderQueue(); // Initial render of the queue
        updateStatus('Ready for Recognition', 'info');
        switchSection('recognition-section');
        console.log('Shazam Clone UI Ready.');
    };

    init();
});