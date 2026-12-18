/**
 * ============================================================================
 * UNIVERSAL MOBILE-FIRST PLAYER SHELL, PRE-EXECUTION TRACK LOADER
 * & RIGHT-SIDE DRAG-AND-DROP TRACKLIST ENGINE
 * File: js/core/player-shell.js
 *
 * - Prompts user at the start of every player to load audio track(s) before run
 * - Provides a Right-Side Drag & Drop Tracklist Panel:
 *     * Docked on the right side on Desktop (>= 900px), slide-in right drawer on Mobile
 *     * Drag & Drop external audio files from OS/Finder to add tracks
 *     * Multi-file picker (+ Aggiungi) to add one or multiple tracks
 *     * Drag & Drop track rows (mouse + touch handle ⠿) to reorder the queue
 *     * Per-track remove button (✕) + Clear All (🗑️)
 *     * Click any track to play, Prev/Next queue controls, and Auto-Next
 * ============================================================================
 */

const PIRATE_PLAYERS_CATALOG = [
    {
        id: 'classic',
        href: 'classic.html',
        emoji: '🪟',
        name: 'WINDOWS MEDIA CLASSIC',
        year: '2000 // MICROSOFT WMP 6.4',
        desc: 'Interfaccia classica grigia Windows 2000 a singola finestra centrale'
    },
    {
        id: 'aom',
        href: 'aom.html',
        emoji: '🐺',
        name: 'AGE OF MYTHOLOGY MP7',
        year: '2002 // ENSEMBLE & SKINS FACTORY',
        desc: 'Testa d\'oro scolpita di Anubi con portali a 14 frame e sfera cremisi'
    },
    {
        id: 'xbox',
        href: 'xbox.html',
        emoji: '🟢',
        name: 'OFFICIAL XBOX MP7.1',
        year: '2002 // BIO-PLASMA CONSOLE',
        desc: 'Bio-Pod verde catodico originale Xbox con equalizzatore a 10 bande'
    },
    {
        id: 'alienware',
        href: 'alienware.html',
        emoji: '👽',
        name: 'ALIENWARE INVADER',
        year: '2004 // THE SKINS FACTORY',
        desc: 'Pod morphing sci-fi con radar tattico 60fps e illuminazione AlienFX'
    },
    {
        id: 'corona',
        href: 'corona.html',
        emoji: '💎',
        name: 'Y2K CORONA 9-SERIES',
        year: '2003 // WMP 9 DEFAULT',
        desc: 'Skin cromata azzurra Y2K con preset colore e analizzatore di spettro'
    },
    {
        id: 'boombox',
        href: 'boombox.html',
        emoji: '📻',
        name: 'SHARP GF-9494 BOOMBOX',
        year: '1980 // GHETTOBLASTER',
        desc: 'Doppi VU meter ad ago, cassetta magnetica rotante e woofer pulsanti'
    },
    {
        id: 'cdj100s',
        href: 'cdj100s.html',
        emoji: '💿',
        name: 'PIONEER CDJ-100S',
        year: '1998 // DIGITAL JOG BREAK',
        desc: 'Lettore CD da club con effetti DSP hardware JET, ZIP e WAH'
    },
    {
        id: 'technics',
        href: 'technics.html',
        emoji: '🎛️',
        name: 'TECHNICS SL-1200',
        year: '1979-2000 // DIRECT DRIVE',
        desc: 'Giradischi a trazione diretta con vinile interattivo e scratch reverse'
    },
    {
        id: 'televideo',
        href: 'televideo.html',
        emoji: '📺',
        name: 'TELEVIDEO // RADIOFAX',
        year: '1988 // CRT TELETEXT',
        desc: 'Terminale CRT a blocchi ANSI con oscilloscopio vettoriale e tasti Fastext'
    }
];

const VALID_AUDIO_EXT_RE = /\.(mp3|wav|m4a|ogg|flac|aac|opus|webm|aif|aiff)$/i;
const PS_STATE_STORAGE_KEY = 'pirate_mediaplayer_state_v1';

/**
 * Persistent IndexedDB store for user audio Files/Blobs across player switches.
 * Falls back gracefully to in-memory only when IndexedDB is unavailable.
 */
class PirateTrackStore {
    constructor() {
        this.dbName = 'pirate_mediaplayer_db';
        this.storeName = 'tracks';
        this.version = 1;
        this.dbPromise = null;
    }

    open() {
        if (this.dbPromise) return this.dbPromise;
        this.dbPromise = new Promise((resolve) => {
            if (typeof indexedDB === 'undefined') {
                resolve(null);
                return;
            }
            try {
                const req = indexedDB.open(this.dbName, this.version);
                req.onupgradeneeded = (e) => {
                    const db = e.target.result;
                    if (!db.objectStoreNames.contains(this.storeName)) {
                        db.createObjectStore(this.storeName, { keyPath: 'id' });
                    }
                };
                req.onsuccess = () => resolve(req.result);
                req.onerror = () => resolve(null);
            } catch (_) {
                resolve(null);
            }
        });
        return this.dbPromise;
    }

    async getAll() {
        const db = await this.open();
        if (!db) return [];
        return new Promise((resolve) => {
            try {
                const tx = db.transaction(this.storeName, 'readonly');
                const store = tx.objectStore(this.storeName);
                const req = store.getAll();
                req.onsuccess = () => {
                    const items = Array.isArray(req.result) ? req.result : [];
                    items.sort((a, b) => (a.order || 0) - (b.order || 0));
                    resolve(items);
                };
                req.onerror = () => resolve([]);
            } catch (_) {
                resolve([]);
            }
        });
    }

    async put(record) {
        const db = await this.open();
        if (!db) return false;
        return new Promise((resolve) => {
            try {
                const tx = db.transaction(this.storeName, 'readwrite');
                tx.objectStore(this.storeName).put(record);
                tx.oncomplete = () => resolve(true);
                tx.onerror = () => resolve(false);
            } catch (_) {
                resolve(false);
            }
        });
    }

    async patch(id, partial) {
        const db = await this.open();
        if (!db) return false;
        return new Promise((resolve) => {
            try {
                const tx = db.transaction(this.storeName, 'readwrite');
                const store = tx.objectStore(this.storeName);
                const getReq = store.get(id);
                getReq.onsuccess = () => {
                    const rec = getReq.result;
                    if (rec) {
                        store.put({ ...rec, ...partial });
                    }
                };
                tx.oncomplete = () => resolve(true);
                tx.onerror = () => resolve(false);
            } catch (_) {
                resolve(false);
            }
        });
    }

    async delete(id) {
        const db = await this.open();
        if (!db) return false;
        return new Promise((resolve) => {
            try {
                const tx = db.transaction(this.storeName, 'readwrite');
                tx.objectStore(this.storeName).delete(id);
                tx.oncomplete = () => resolve(true);
                tx.onerror = () => resolve(false);
            } catch (_) {
                resolve(false);
            }
        });
    }

    async clear() {
        const db = await this.open();
        if (!db) return false;
        return new Promise((resolve) => {
            try {
                const tx = db.transaction(this.storeName, 'readwrite');
                tx.objectStore(this.storeName).clear();
                tx.oncomplete = () => resolve(true);
                tx.onerror = () => resolve(false);
            } catch (_) {
                resolve(false);
            }
        });
    }
}

class PirateMobilePlayerShell {
    constructor() {
        this.audioEl = document.querySelector('audio');
        this.store = new PirateTrackStore();
        this.tracks = [];
        this.currentIndex = -1;
        this.activeTrackId = null;
        this.trackUidSeq = 1;
        this.hasLoadedInitialTrack = false;
        this.autoAdvance = true;
        this.draggingTrackId = null;
        this._lastEndedStamp = 0;

        this.loadUiState();
        this.currentPlayer = this.detectCurrentPlayer();
        this.init();
    }

    loadUiState() {
        try {
            const raw = localStorage.getItem(PS_STATE_STORAGE_KEY);
            if (!raw) return;
            const st = JSON.parse(raw);
            if (typeof st.activeTrackId === 'string') this.activeTrackId = st.activeTrackId;
            if (typeof st.autoAdvance === 'boolean') this.autoAdvance = st.autoAdvance;
            if (typeof st.trackUidSeq === 'number' && st.trackUidSeq > 0) this.trackUidSeq = st.trackUidSeq;
        } catch (_) {}
    }

    saveUiState() {
        try {
            localStorage.setItem(PS_STATE_STORAGE_KEY, JSON.stringify({
                activeTrackId: this.activeTrackId,
                autoAdvance: this.autoAdvance,
                trackUidSeq: this.trackUidSeq
            }));
        } catch (_) {}
    }

    detectCurrentPlayer() {
        const bodyId = document.body.getAttribute('data-player-id');
        if (bodyId) {
            const found = PIRATE_PLAYERS_CATALOG.find((p) => p.id === bodyId);
            if (found) return found;
        }
        const path = (window.location.pathname.split('/').pop() || '').toLowerCase();
        return PIRATE_PLAYERS_CATALOG.find((p) => p.href.toLowerCase() === path) || PIRATE_PLAYERS_CATALOG[0];
    }

    init() {
        document.body.classList.add('ps-shell-ready');

        // Open right-side tracklist by default on wide desktop screens (>= 900px)
        if (window.innerWidth >= 900) {
            document.body.classList.add('ps-playlist-open');
        }

        // Hold audio execution until user selects initial track(s)
        if (this.audioEl) {
            try {
                this.audioEl.pause();
                this.audioEl.removeAttribute('autoplay');
                this.audioEl.removeAttribute('src');
            } catch (_) {}

            // Universal fallback auto-advance if individual player doesn't call handleTrackEnded()
            this.audioEl.addEventListener('ended', () => {
                setTimeout(() => {
                    this.handleTrackEnded();
                }, 25);
            });
        }

        this.upgradeTopNavbar();
        this.buildVerticalPlayerDrawer();
        this.buildRightPlaylistPanel();
        this.buildPreExecutionTrackGate();
        this.bindGlobalFileDropGuard();

        // Restore persisted tracklist across player switches; only open gate if queue is empty
        this.restorePersistedTracks();
    }

    async restorePersistedTracks() {
        let saved = [];
        try {
            saved = await this.store.getAll();
        } catch (_) {
            saved = [];
        }

        const usable = saved.filter((rec) => rec && rec.id && rec.file);
        if (!usable.length) {
            this.openTrackGate(true);
            return;
        }

        let maxSeq = this.trackUidSeq;
        this.tracks = usable.map((rec) => {
            const m = /^trk-(\d+)$/.exec(rec.id);
            if (m) maxSeq = Math.max(maxSeq, Number(m[1]) + 1);
            return {
                id: rec.id,
                url: URL.createObjectURL(rec.file),
                title: rec.title || 'Audio Track',
                artist: rec.artist || 'Traccia Utente',
                fileName: rec.fileName || rec.title || 'track.audio',
                sizeLabel: rec.sizeLabel || '',
                durationLabel: rec.durationLabel || '--:--'
            };
        });
        this.trackUidSeq = maxSeq;

        const restoredIdx = this.activeTrackId
            ? Math.max(0, this.tracks.findIndex((t) => t.id === this.activeTrackId))
            : 0;

        this.selectTrack(restoredIdx, false);
        this.tracks.forEach((tr) => {
            if (tr.durationLabel === '--:--') this.probeTrackDuration(tr);
        });
    }

    getActiveTrack() {
        if (this.currentIndex >= 0 && this.tracks[this.currentIndex]) {
            return this.tracks[this.currentIndex];
        }
        return null;
    }

    /* ========================================================================
       1. COMPACT MOBILE-FIRST TOP BAR
       ======================================================================== */
    upgradeTopNavbar() {
        let nav = document.querySelector('.retro-nav-bar');
        if (!nav) {
            nav = document.createElement('nav');
            nav.className = 'retro-nav-bar';
            document.body.prepend(nav);
        }

        nav.classList.add('ps-upgraded');
        nav.innerHTML = `
            <button type="button" class="ps-nav-btn" id="ps-btn-open-drawer" aria-label="Apri menu verticale player">
                <span>☰</span><span>PLAYER</span>
            </button>
            <div class="ps-nav-center">
                <div class="ps-nav-player-name">${this.currentPlayer.emoji} ${this.currentPlayer.name}</div>
                <div class="ps-nav-track-name" id="ps-nav-track-label">Nessuna traccia caricata</div>
            </div>
            <button type="button" class="ps-nav-btn accent" id="ps-btn-toggle-playlist" aria-label="Apri o chiudi elenco tracce a destra">
                <span>🎶</span><span>TRACCE</span><span class="ps-count-badge" id="ps-nav-track-count">0</span>
            </button>
        `;

        document.getElementById('ps-btn-open-drawer').addEventListener('click', () => this.openPlayerDrawer());
        document.getElementById('ps-btn-toggle-playlist').addEventListener('click', () => this.togglePlaylistPanel());
    }

    /* ========================================================================
       2. LEFT VERTICAL SCROLLING PLAYER MENU DRAWER
       ======================================================================== */
    buildVerticalPlayerDrawer() {
        const wrap = document.createElement('div');
        wrap.className = 'ps-drawer-backdrop';
        wrap.id = 'ps-player-drawer';
        wrap.hidden = true;

        const itemsHtml = PIRATE_PLAYERS_CATALOG.map((p) => `
            <a href="${p.href}" class="ps-player-item${p.id === this.currentPlayer.id ? ' active' : ''}">
                <div class="ps-player-emoji">${p.emoji}</div>
                <div class="ps-player-meta">
                    <span class="ps-player-title">${p.name}</span>
                    <span class="ps-player-era">${p.year}</span>
                </div>
            </a>
        `).join('');

        wrap.innerHTML = `
            <aside class="ps-drawer-panel" role="dialog" aria-label="Menu selezione player">
                <div class="ps-drawer-header">
                    <span class="ps-drawer-title">SELEZIONA PLAYER</span>
                    <button type="button" class="ps-drawer-close" id="ps-btn-close-drawer" aria-label="Chiudi">✕</button>
                </div>
                <div class="ps-drawer-scroll">
                    <a href="index.html" class="ps-drawer-home-link">🏠 MENU INIZIALE VERTICALE</a>
                    ${itemsHtml}
                </div>
            </aside>
        `;

        document.body.appendChild(wrap);

        document.getElementById('ps-btn-close-drawer').addEventListener('click', () => this.closePlayerDrawer());
        wrap.addEventListener('click', (e) => {
            if (e.target === wrap) this.closePlayerDrawer();
        });
    }

    openPlayerDrawer() {
        document.getElementById('ps-player-drawer').hidden = false;
    }

    closePlayerDrawer() {
        document.getElementById('ps-player-drawer').hidden = true;
    }

    /* ========================================================================
       3. RIGHT-SIDE DRAG & DROP TRACKLIST PANEL
       ======================================================================== */
    buildRightPlaylistPanel() {
        // Mobile backdrop when right drawer is open on small screens
        const backdrop = document.createElement('div');
        backdrop.className = 'ps-playlist-backdrop';
        backdrop.id = 'ps-playlist-backdrop';
        backdrop.addEventListener('click', () => this.closePlaylistPanel());
        document.body.appendChild(backdrop);

        // Right-edge quick pull tab when panel is collapsed
        const edgeTab = document.createElement('button');
        edgeTab.type = 'button';
        edgeTab.className = 'ps-playlist-edge-tab';
        edgeTab.id = 'ps-playlist-edge-tab';
        edgeTab.title = 'Apri elenco tracce';
        edgeTab.setAttribute('aria-label', 'Apri elenco tracce');
        edgeTab.innerHTML = `
            <span>‹</span>
            <span>🎶</span>
            <span class="ps-count-badge" id="ps-edge-track-count">0</span>
        `;
        edgeTab.addEventListener('click', () => this.openPlaylistPanel());
        document.body.appendChild(edgeTab);

        // Right-side Tracklist Panel
        const panel = document.createElement('aside');
        panel.className = 'ps-playlist-panel';
        panel.id = 'ps-playlist-panel';
        panel.setAttribute('aria-label', 'Elenco tracce con drag and drop');

        panel.innerHTML = `
            <div class="ps-pl-header">
                <div class="ps-pl-header-left">
                    <span class="ps-pl-title">ELENCO TRACCE</span>
                    <span class="ps-count-badge" id="ps-panel-track-count">0</span>
                </div>
                <div class="ps-pl-header-actions">
                    <button type="button" class="ps-pl-icon-btn danger" id="ps-btn-clear-playlist" title="Rimuovi tutte le tracce" hidden>🗑️ Svuota</button>
                    <button type="button" class="ps-pl-icon-btn" id="ps-btn-close-playlist" title="Chiudi pannello tracce" aria-label="Chiudi pannello tracce">›</button>
                </div>
            </div>

            <div class="ps-pl-dropzone-wrap">
                <label class="ps-pl-dropzone" id="ps-sidebar-dropzone" for="ps-universal-file-input">
                    <span class="ps-pl-drop-plus">+</span>
                    <span class="ps-pl-drop-copy">
                        <span class="ps-pl-drop-main">AGGIUNGI O TRASCINA BRANI</span>
                        <span class="ps-pl-drop-sub">Drop file audio qui · selezione multipla</span>
                    </span>
                </label>
            </div>

            <div class="ps-pl-list" id="ps-playlist-list" role="list"></div>

            <div class="ps-pl-footer">
                <div class="ps-pl-transport-row">
                    <button type="button" class="ps-pl-ctrl-btn" id="ps-pl-prev-btn" title="Traccia precedente" disabled>⏮ Prec</button>
                    <button type="button" class="ps-pl-ctrl-btn toggle-on" id="ps-pl-autonext-btn" title="Passaggio automatico al brano successivo">🔁 Auto</button>
                    <button type="button" class="ps-pl-ctrl-btn" id="ps-pl-next-btn" title="Traccia successiva" disabled>Succ ⏭</button>
                </div>
                <div class="ps-pl-hint">Trascina ⠿ per riordinare · ✕ per rimuovere</div>
            </div>
        `;

        document.body.appendChild(panel);

        document.getElementById('ps-btn-close-playlist').addEventListener('click', () => this.closePlaylistPanel());
        document.getElementById('ps-btn-clear-playlist').addEventListener('click', () => this.clearAllTracks());

        document.getElementById('ps-pl-prev-btn').addEventListener('click', () => this.prevTrack(true));
        document.getElementById('ps-pl-next-btn').addEventListener('click', () => this.nextTrack(true));
        const autoBtn = document.getElementById('ps-pl-autonext-btn');
        autoBtn.classList.toggle('toggle-on', this.autoAdvance);
        autoBtn.addEventListener('click', (e) => {
            this.autoAdvance = !this.autoAdvance;
            e.currentTarget.classList.toggle('toggle-on', this.autoAdvance);
            this.saveUiState();
        });

        // External file Drag & Drop over the entire right-side panel
        let extDragDepth = 0;
        const isExternalFileDrag = (e) => {
            if (this.draggingTrackId) return false;
            const types = (e.dataTransfer && e.dataTransfer.types) ? Array.from(e.dataTransfer.types) : [];
            return types.includes('Files');
        };

        panel.addEventListener('dragenter', (e) => {
            if (!isExternalFileDrag(e)) return;
            e.preventDefault();
            extDragDepth++;
            panel.classList.add('ext-dragover');
        });

        panel.addEventListener('dragover', (e) => {
            if (!isExternalFileDrag(e)) return;
            e.preventDefault();
            if (e.dataTransfer) e.dataTransfer.dropEffect = 'copy';
            panel.classList.add('ext-dragover');
        });

        panel.addEventListener('dragleave', (e) => {
            if (!isExternalFileDrag(e)) return;
            extDragDepth = Math.max(0, extDragDepth - 1);
            if (extDragDepth === 0) {
                panel.classList.remove('ext-dragover');
            }
        });

        panel.addEventListener('drop', (e) => {
            if (!isExternalFileDrag(e)) return;
            e.preventDefault();
            e.stopPropagation();
            extDragDepth = 0;
            panel.classList.remove('ext-dragover');
            if (e.dataTransfer && e.dataTransfer.files && e.dataTransfer.files.length) {
                this.addFiles(e.dataTransfer.files);
            }
        });

        this.renderPlaylistPanel();
    }

    openPlaylistPanel() {
        document.body.classList.add('ps-playlist-open');
    }

    closePlaylistPanel() {
        document.body.classList.remove('ps-playlist-open');
    }

    togglePlaylistPanel() {
        document.body.classList.toggle('ps-playlist-open');
    }

    /* ========================================================================
       4. PRE-EXECUTION TRACK LOADER GATE
       ======================================================================== */
    buildPreExecutionTrackGate() {
        const gate = document.createElement('div');
        gate.className = 'ps-gate-backdrop';
        gate.id = 'ps-track-gate';
        gate.hidden = true;

        gate.innerHTML = `
            <div class="ps-gate-card" role="dialog" aria-modal="true" aria-labelledby="ps-gate-heading">
                <div class="ps-gate-badge">${this.currentPlayer.emoji} ${this.currentPlayer.name}</div>
                <h2 class="ps-gate-title" id="ps-gate-heading">Carica le tracce audio</h2>
                <p class="ps-gate-desc">Seleziona o trascina uno o più brani prima di avviare il player. Potrai gestirli nell'elenco a destra.</p>

                <label class="ps-upload-dropzone" id="ps-upload-dropzone" for="ps-universal-file-input">
                    <span class="ps-upload-icon">📂</span>
                    <span class="ps-upload-cta-text">TOCCA O TRASCINA QUI I BRANI</span>
                    <span class="ps-upload-formats">MP3 · WAV · M4A · OGG · AAC · FLAC (anche multipli)</span>
                </label>
                <input type="file" id="ps-universal-file-input" accept="audio/*,.mp3,.wav,.m4a,.ogg,.flac,.aac" multiple hidden>

                <div class="ps-gate-footer-links">
                    <a href="index.html" class="ps-gate-link">← Menu Player</a>
                    <button type="button" class="ps-gate-link" id="ps-btn-cancel-gate" hidden>Chiudi ✕</button>
                </div>
            </div>
        `;

        document.body.appendChild(gate);

        const fileInput = document.getElementById('ps-universal-file-input');
        const dropzone = document.getElementById('ps-upload-dropzone');

        fileInput.addEventListener('change', (e) => {
            if (e.target.files && e.target.files.length) {
                this.addFiles(e.target.files);
            }
            fileInput.value = '';
        });

        dropzone.addEventListener('dragover', (e) => {
            e.preventDefault();
            dropzone.classList.add('dragover');
        });
        dropzone.addEventListener('dragleave', () => dropzone.classList.remove('dragover'));
        dropzone.addEventListener('drop', (e) => {
            e.preventDefault();
            e.stopPropagation();
            dropzone.classList.remove('dragover');
            if (e.dataTransfer && e.dataTransfer.files && e.dataTransfer.files.length) {
                this.addFiles(e.dataTransfer.files);
            }
        });

        document.getElementById('ps-btn-cancel-gate').addEventListener('click', () => {
            if (this.hasLoadedInitialTrack) this.closeTrackGate();
        });
    }

    bindGlobalFileDropGuard() {
        // Prevent accidental browser page navigation if user drops audio files onto window
        window.addEventListener('dragover', (e) => {
            const types = (e.dataTransfer && e.dataTransfer.types) ? Array.from(e.dataTransfer.types) : [];
            if (types.includes('Files')) {
                e.preventDefault();
            }
        });

        window.addEventListener('drop', (e) => {
            const types = (e.dataTransfer && e.dataTransfer.types) ? Array.from(e.dataTransfer.types) : [];
            if (!this.draggingTrackId && types.includes('Files')) {
                e.preventDefault();
                if (e.dataTransfer.files && e.dataTransfer.files.length) {
                    this.addFiles(e.dataTransfer.files);
                    this.openPlaylistPanel();
                }
            }
        });
    }

    openTrackGate(isInitial = false) {
        if (!isInitial && this.tracks.length > 0) {
            // When tracks already exist, opening from player Open button reveals the right-side panel & file picker
            this.openPlaylistPanel();
            const inp = document.getElementById('ps-universal-file-input');
            if (inp) inp.click();
            return;
        }
        const gate = document.getElementById('ps-track-gate');
        const cancelBtn = document.getElementById('ps-btn-cancel-gate');
        if (cancelBtn) cancelBtn.hidden = isInitial && !this.hasLoadedInitialTrack;
        gate.hidden = false;
    }

    closeTrackGate() {
        const gate = document.getElementById('ps-track-gate');
        if (gate) gate.hidden = true;
    }

    /* ========================================================================
       5. MULTI-TRACK ADD, REMOVE, REORDER & SELECTION LOGIC
       ======================================================================== */
    addFiles(fileList) {
        const files = Array.from(fileList || []).filter((f) => {
            return (f.type && f.type.startsWith('audio/')) || VALID_AUDIO_EXT_RE.test(f.name || '');
        });
        if (!files.length) return;

        const wasEmpty = this.tracks.length === 0;

        files.forEach((file) => {
            const blobUrl = URL.createObjectURL(file);
            const rawTitle = file.name.replace(/\.[^/.]+$/, '').replace(/[_]+/g, ' ').trim() || 'Audio Track';
            const mb = (file.size / (1024 * 1024)).toFixed(1);
            const trackObj = {
                id: `trk-${this.trackUidSeq++}`,
                url: blobUrl,
                title: rawTitle,
                artist: 'Traccia Utente',
                fileName: file.name,
                sizeLabel: `${mb} MB`,
                durationLabel: '--:--'
            };
            const order = this.tracks.length;
            this.tracks.push(trackObj);
            this.store.put({
                id: trackObj.id,
                file,
                fileName: trackObj.fileName,
                title: trackObj.title,
                artist: trackObj.artist,
                sizeLabel: trackObj.sizeLabel,
                durationLabel: trackObj.durationLabel,
                order
            });
            this.probeTrackDuration(trackObj);
        });
        this.saveUiState();

        if (wasEmpty) {
            // Load first track ready for playback (without forced autoplay before user presses Play)
            this.selectTrack(0, false);
        } else {
            this.syncActiveIndex();
            this.renderPlaylistPanel();
            this.emitPlaylistUpdated();
            this.closeTrackGate();
        }
    }

    probeTrackDuration(trackObj) {
        try {
            const probe = new Audio();
            probe.preload = 'metadata';
            probe.src = trackObj.url;
            probe.addEventListener('loadedmetadata', () => {
                if (isFinite(probe.duration) && probe.duration > 0) {
                    const m = String(Math.floor(probe.duration / 60)).padStart(2, '0');
                    const s = String(Math.floor(probe.duration % 60)).padStart(2, '0');
                    trackObj.durationLabel = `${m}:${s}`;
                    this.store.patch(trackObj.id, { durationLabel: trackObj.durationLabel });
                    this.renderPlaylistPanel();
                    this.emitPlaylistUpdated();
                }
            }, { once: true });
        } catch (_) {}
    }

    removeTrack(trackId) {
        const idx = this.tracks.findIndex((t) => t.id === trackId);
        if (idx === -1) return;

        const removed = this.tracks[idx];
        const wasActive = removed.id === this.activeTrackId;
        const wasPlaying = Boolean(this.audioEl && !this.audioEl.paused);

        this.tracks.splice(idx, 1);
        this.store.delete(removed.id);
        this.persistTrackOrder();
        if (removed.url) {
            try { URL.revokeObjectURL(removed.url); } catch (_) {}
        }

        if (this.tracks.length === 0) {
            this.resetEmptyState();
            return;
        }

        if (wasActive) {
            const nextIdx = Math.min(idx, this.tracks.length - 1);
            this.selectTrack(nextIdx, wasPlaying);
        } else {
            this.syncActiveIndex();
            this.renderPlaylistPanel();
            this.emitPlaylistUpdated();
        }
    }

    clearAllTracks() {
        this.tracks.forEach((t) => {
            if (t.url) {
                try { URL.revokeObjectURL(t.url); } catch (_) {}
            }
        });
        this.tracks = [];
        this.store.clear();
        this.resetEmptyState();
    }

    resetEmptyState() {
        this.currentIndex = -1;
        this.activeTrackId = null;
        this.hasLoadedInitialTrack = false;

        if (this.audioEl) {
            try {
                this.audioEl.pause();
                this.audioEl.removeAttribute('src');
                this.audioEl.load();
            } catch (_) {}
        }

        const navTrack = document.getElementById('ps-nav-track-label');
        if (navTrack) navTrack.textContent = 'Nessuna traccia caricata';

        this.saveUiState();
        this.renderPlaylistPanel();
        this.emitPlaylistUpdated();
        window.dispatchEvent(new CustomEvent('pirate:trackcleared'));
    }

    persistTrackOrder() {
        this.tracks.forEach((tr, i) => {
            this.store.patch(tr.id, { order: i });
        });
    }

    reorderTrack(fromIdx, toIdx) {
        if (
            fromIdx === toIdx ||
            fromIdx < 0 ||
            toIdx < 0 ||
            fromIdx >= this.tracks.length ||
            toIdx >= this.tracks.length
        ) {
            return;
        }
        const [moved] = this.tracks.splice(fromIdx, 1);
        this.tracks.splice(toIdx, 0, moved);
        this.persistTrackOrder();
        this.syncActiveIndex();
        this.renderPlaylistPanel();
        this.emitPlaylistUpdated();
    }

    syncActiveIndex() {
        if (!this.activeTrackId) {
            this.currentIndex = this.tracks.length ? 0 : -1;
            return;
        }
        const idx = this.tracks.findIndex((t) => t.id === this.activeTrackId);
        this.currentIndex = idx;
    }

    selectTrack(index, autoPlay = false) {
        if (!this.tracks.length) {
            this.openTrackGate(false);
            return false;
        }
        const safeIdx = ((index % this.tracks.length) + this.tracks.length) % this.tracks.length;
        const track = this.tracks[safeIdx];
        this.currentIndex = safeIdx;
        this.activeTrackId = track.id;
        this.saveUiState();

        this.applyTrackToPlayer({
            ...track,
            index: safeIdx,
            total: this.tracks.length,
            autoPlay: Boolean(autoPlay)
        });

        this.renderPlaylistPanel();
        this.emitPlaylistUpdated();
        return true;
    }

    nextTrack(autoPlay = true) {
        if (!this.tracks.length) {
            this.openTrackGate(false);
            return false;
        }
        if (this.tracks.length === 1) {
            if (this.audioEl) this.audioEl.currentTime = 0;
            if (autoPlay && this.audioEl) this.audioEl.play().catch(() => {});
            return true;
        }
        return this.selectTrack(this.currentIndex + 1, autoPlay);
    }

    prevTrack(autoPlay = true) {
        if (!this.tracks.length) {
            this.openTrackGate(false);
            return false;
        }
        if (this.tracks.length === 1) {
            if (this.audioEl) this.audioEl.currentTime = 0;
            if (autoPlay && this.audioEl) this.audioEl.play().catch(() => {});
            return true;
        }
        return this.selectTrack(this.currentIndex - 1, autoPlay);
    }

    handleTrackEnded() {
        const now = Date.now();
        if (now - this._lastEndedStamp < 300) return true;
        if (this.autoAdvance && this.tracks.length > 1) {
            this._lastEndedStamp = now;
            this.nextTrack(true);
            return true;
        }
        return false;
    }

    emitPlaylistUpdated() {
        window.dispatchEvent(new CustomEvent('pirate:playlistupdated', {
            detail: {
                tracks: this.tracks.slice(),
                currentIndex: this.currentIndex,
                activeTrackId: this.activeTrackId
            }
        }));
    }

    /* ========================================================================
       6. RENDER RIGHT-SIDE DRAG & DROP TRACKLIST ROWS (MOUSE + TOUCH REORDER)
       ======================================================================== */
    renderPlaylistPanel() {
        const count = this.tracks.length;
        ['ps-nav-track-count', 'ps-edge-track-count', 'ps-panel-track-count'].forEach((id) => {
            const el = document.getElementById(id);
            if (el) el.textContent = String(count);
        });

        const clearBtn = document.getElementById('ps-btn-clear-playlist');
        if (clearBtn) clearBtn.hidden = count === 0;

        const prevBtn = document.getElementById('ps-pl-prev-btn');
        const nextBtn = document.getElementById('ps-pl-next-btn');
        if (prevBtn) prevBtn.disabled = count === 0;
        if (nextBtn) nextBtn.disabled = count === 0;

        const listEl = document.getElementById('ps-playlist-list');
        if (!listEl) return;
        listEl.innerHTML = '';

        if (count === 0) {
            listEl.innerHTML = `
                <div class="ps-pl-empty">
                    <span class="ps-pl-empty-icon">🎵</span>
                    <span class="ps-pl-empty-text">Nessuna traccia in coda.<br>Trascina qui i tuoi file audio o clicca <strong>+ Aggiungi</strong>.</span>
                </div>
            `;
            return;
        }

        const clearDropClasses = () => {
            listEl.querySelectorAll('.ps-track-row').forEach((r) => {
                r.classList.remove('drop-before', 'drop-after', 'is-dragging');
            });
        };

        this.tracks.forEach((tr, idx) => {
            const isActive = tr.id === this.activeTrackId;
            const row = document.createElement('div');
            row.className = `ps-track-row${isActive ? ' active' : ''}`;
            row.setAttribute('role', 'listitem');
            row.setAttribute('draggable', 'true');
            row.dataset.trackId = tr.id;
            row.dataset.index = String(idx);

            const numText = isActive ? '▶' : String(idx + 1).padStart(2, '0');

            row.innerHTML = `
                <span class="ps-track-handle" title="Trascina per riordinare" aria-label="Trascina per riordinare">⠿</span>
                <span class="ps-track-index">${numText}</span>
                <div class="ps-track-meta" title="${this.escapeAttr(tr.title)}">
                    <span class="ps-track-title">${this.escapeHtml(tr.title)}</span>
                    <span class="ps-track-sub">
                        <span>${tr.durationLabel || '--:--'}</span>
                        <span>·</span>
                        <span>${tr.sizeLabel || ''}</span>
                    </span>
                </div>
                <button type="button" class="ps-track-remove" title="Rimuovi traccia" aria-label="Rimuovi ${this.escapeAttr(tr.title)}">✕</button>
            `;

            // Click row to load & play track
            row.addEventListener('click', (e) => {
                if (e.target.closest('.ps-track-remove') || e.target.closest('.ps-track-handle')) return;
                this.selectTrack(idx, true);
            });

            // Remove track button
            row.querySelector('.ps-track-remove').addEventListener('click', (e) => {
                e.stopPropagation();
                this.removeTrack(tr.id);
            });

            // HTML5 Desktop Drag & Drop Reordering
            row.addEventListener('dragstart', (e) => {
                this.draggingTrackId = tr.id;
                row.classList.add('is-dragging');
                if (e.dataTransfer) {
                    e.dataTransfer.effectAllowed = 'move';
                    try { e.dataTransfer.setData('text/plain', tr.id); } catch (_) {}
                }
            });

            row.addEventListener('dragover', (e) => {
                if (!this.draggingTrackId || this.draggingTrackId === tr.id) return;
                e.preventDefault();
                if (e.dataTransfer) e.dataTransfer.dropEffect = 'move';

                const rect = row.getBoundingClientRect();
                const isAfter = (e.clientY - rect.top) > rect.height / 2;
                row.classList.toggle('drop-before', !isAfter);
                row.classList.toggle('drop-after', isAfter);
            });

            row.addEventListener('dragleave', () => {
                row.classList.remove('drop-before', 'drop-after');
            });

            row.addEventListener('drop', (e) => {
                if (!this.draggingTrackId) return;
                e.preventDefault();
                e.stopPropagation();

                const draggedId = this.draggingTrackId;
                this.draggingTrackId = null;

                const fromIdx = this.tracks.findIndex((t) => t.id === draggedId);
                let targetIdx = idx;
                const rect = row.getBoundingClientRect();
                const isAfter = (e.clientY - rect.top) > rect.height / 2;

                clearDropClasses();
                if (fromIdx === -1 || fromIdx === targetIdx) return;

                if (fromIdx < targetIdx && !isAfter) targetIdx -= 1;
                else if (fromIdx > targetIdx && isAfter) targetIdx += 1;

                this.reorderTrack(fromIdx, Math.max(0, Math.min(this.tracks.length - 1, targetIdx)));
            });

            row.addEventListener('dragend', () => {
                this.draggingTrackId = null;
                clearDropClasses();
            });

            // Touch / Mobile Pointer Drag Reordering via ⠿ Handle
            const handle = row.querySelector('.ps-track-handle');
            handle.addEventListener('pointerdown', (e) => {
                if (e.pointerType === 'mouse') return; // Mouse uses native HTML5 dragstart
                e.preventDefault();
                e.stopPropagation();
                handle.setPointerCapture(e.pointerId);

                this.draggingTrackId = tr.id;
                row.classList.add('is-dragging');
                let hoverTargetIdx = idx;
                let hoverAfter = false;

                const onMove = (ev) => {
                    const hit = document.elementFromPoint(ev.clientX, ev.clientY);
                    const targetRow = hit && hit.closest ? hit.closest('.ps-track-row') : null;
                    listEl.querySelectorAll('.ps-track-row').forEach((r) => {
                        r.classList.remove('drop-before', 'drop-after');
                    });
                    if (targetRow && targetRow !== row) {
                        const rIdx = Number(targetRow.dataset.index);
                        const rect = targetRow.getBoundingClientRect();
                        hoverAfter = (ev.clientY - rect.top) > rect.height / 2;
                        hoverTargetIdx = rIdx;
                        targetRow.classList.toggle('drop-before', !hoverAfter);
                        targetRow.classList.toggle('drop-after', hoverAfter);
                    }
                };

                const onUp = () => {
                    handle.removeEventListener('pointermove', onMove);
                    handle.removeEventListener('pointerup', onUp);
                    handle.removeEventListener('pointercancel', onUp);
                    const fromIdx = this.tracks.findIndex((t) => t.id === tr.id);
                    this.draggingTrackId = null;
                    clearDropClasses();

                    let dest = hoverTargetIdx;
                    if (fromIdx !== -1 && fromIdx !== dest) {
                        if (fromIdx < dest && !hoverAfter) dest -= 1;
                        else if (fromIdx > dest && hoverAfter) dest += 1;
                        this.reorderTrack(fromIdx, Math.max(0, Math.min(this.tracks.length - 1, dest)));
                    }
                };

                handle.addEventListener('pointermove', onMove);
                handle.addEventListener('pointerup', onUp);
                handle.addEventListener('pointercancel', onUp);
            });

            listEl.appendChild(row);
        });
    }

    /* ========================================================================
       7. APPLY LOADED TRACK TO ACTIVE PLAYER
       ======================================================================== */
    applyTrackToPlayer(detail) {
        this.hasLoadedInitialTrack = true;

        if (this.audioEl) {
            try { this.audioEl.pause(); } catch (_) {}

            if (detail.url.startsWith('blob:') || window.location.protocol === 'file:') {
                this.audioEl.removeAttribute('crossorigin');
            }
            this.audioEl.src = detail.url;
            this.audioEl.load();
        }

        const navTrack = document.getElementById('ps-nav-track-label');
        if (navTrack) navTrack.textContent = `♪ ${detail.title}`;

        const upperTitle = detail.title.toUpperCase();
        const titleTargets = [
            'cassette-track-title',
            'xbox-now-title',
            'hud-track-title',
            'aom-now-title',
            'corona-track-title',
            'cd-disc-label-a'
        ];
        titleTargets.forEach((id) => {
            const el = document.getElementById(id);
            if (el) el.textContent = upperTitle;
        });

        const marqueeTargets = ['anubis-marquee-text', 'pod-marquee-text'];
        marqueeTargets.forEach((id) => {
            const el = document.getElementById(id);
            if (el) el.textContent = `${detail.artist} - ${detail.title}`;
        });

        const txMarquee = document.getElementById('tx-marquee');
        if (txMarquee) {
            txMarquee.textContent = `*** TRACCIA CARICATA: ${upperTitle} (${detail.sizeLabel}) *** PREMI PLAY [100] PER AVVIARE LA RIPRODUZIONE ***`;
        }

        // Dispatch universal event for player-specific engines
        window.dispatchEvent(new CustomEvent('pirate:trackloaded', { detail }));

        this.closeTrackGate();
    }

    escapeHtml(str) {
        return String(str || '')
            .replace(/&/g, '&amp;')
            .replace(/</g, '&lt;')
            .replace(/>/g, '&gt;');
    }

    escapeAttr(str) {
        return this.escapeHtml(str).replace(/"/g, '&quot;');
    }
}

window.addEventListener('DOMContentLoaded', () => {
    window.pirateShell = new PirateMobilePlayerShell();
});
