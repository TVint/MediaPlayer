/**
 * ============================================================================
 * UNIVERSAL MOBILE-FIRST PLAYER SHELL & PRE-EXECUTION TRACK LOADER
 * File: js/core/player-shell.js
 *
 * - Prompts user AT THE START of every player to load an audio track before run
 * - Upgrades top navbar into a mobile-first compact bar
 * - Provides vertical scrolling Player Switcher Drawer + link to index.html
 * - Injects chosen audio File (blob URL) into the active player's <audio> tag
 *   and syncs track titles across all 9 players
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

class PirateMobilePlayerShell {
    constructor() {
        this.audioEl = document.querySelector('audio');
        this.currentBlobUrl = null;
        this.hasLoadedInitialTrack = false;
        this.currentPlayer = this.detectCurrentPlayer();

        this.init();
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
        // Hold audio execution until user selects the initial track
        if (this.audioEl) {
            try {
                this.audioEl.pause();
                this.audioEl.removeAttribute('autoplay');
                this.defaultDemoSrc = this.audioEl.getAttribute('src') || 'test-track.mp3';
                this.audioEl.removeAttribute('src');
            } catch (_) {}
        }

        this.upgradeTopNavbar();
        this.buildVerticalPlayerDrawer();
        this.buildPreExecutionTrackGate();

        // Always ask at the start of the player which track to load before execution
        this.openTrackGate(true);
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
            <button type="button" class="ps-nav-btn accent" id="ps-btn-change-track" aria-label="Carica traccia audio">
                <span>📂</span><span>BRANO</span>
            </button>
        `;

        document.getElementById('ps-btn-open-drawer').addEventListener('click', () => this.openPlayerDrawer());
        document.getElementById('ps-btn-change-track').addEventListener('click', () => this.openTrackGate(false));
    }

    /* ========================================================================
       2. VERTICAL SCROLLING PLAYER MENU DRAWER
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
       3. PRE-EXECUTION TRACK LOADER GATE
       ======================================================================== */
    buildPreExecutionTrackGate() {
        const gate = document.createElement('div');
        gate.className = 'ps-gate-backdrop';
        gate.id = 'ps-track-gate';
        gate.hidden = true;

        gate.innerHTML = `
            <div class="ps-gate-card" role="dialog" aria-modal="true" aria-labelledby="ps-gate-heading">
                <div class="ps-gate-badge">${this.currentPlayer.emoji} ${this.currentPlayer.name}</div>
                <h2 class="ps-gate-title" id="ps-gate-heading">Carica la traccia audio</h2>
                <p class="ps-gate-desc">Scegli il brano dal tuo smartphone o computer prima di avviare il player.</p>

                <label class="ps-upload-dropzone" id="ps-upload-dropzone" for="ps-universal-file-input">
                    <span class="ps-upload-icon">📂</span>
                    <span class="ps-upload-cta-text">TOCCA PER CARICARE UN BRANO</span>
                    <span class="ps-upload-formats">MP3 · WAV · M4A · OGG · AAC · FLAC</span>
                </label>
                <input type="file" id="ps-universal-file-input" accept="audio/*,.mp3,.wav,.m4a,.ogg,.flac,.aac" hidden>

                <button type="button" class="ps-demo-btn" id="ps-btn-use-demo">
                    🎧 Oppure carica traccia demo (test-track.mp3)
                </button>

                <div class="ps-gate-footer-links">
                    <a href="index.html" class="ps-gate-link">← Menu Player</a>
                    <button type="button" class="ps-gate-link" id="ps-btn-cancel-gate" hidden>Annulla ✕</button>
                </div>
            </div>
        `;

        document.body.appendChild(gate);

        const fileInput = document.getElementById('ps-universal-file-input');
        const dropzone = document.getElementById('ps-upload-dropzone');

        fileInput.addEventListener('change', (e) => {
            const file = e.target.files && e.target.files[0];
            if (file) this.loadUserFile(file);
            fileInput.value = '';
        });

        dropzone.addEventListener('dragover', (e) => {
            e.preventDefault();
            dropzone.classList.add('dragover');
        });
        dropzone.addEventListener('dragleave', () => dropzone.classList.remove('dragover'));
        dropzone.addEventListener('drop', (e) => {
            e.preventDefault();
            dropzone.classList.remove('dragover');
            const file = e.dataTransfer && e.dataTransfer.files && e.dataTransfer.files[0];
            if (file) this.loadUserFile(file);
        });

        document.getElementById('ps-btn-use-demo').addEventListener('click', () => {
            this.loadDemoTrack();
        });

        document.getElementById('ps-btn-cancel-gate').addEventListener('click', () => {
            if (this.hasLoadedInitialTrack) this.closeTrackGate();
        });
    }

    openTrackGate(isInitial = false) {
        const gate = document.getElementById('ps-track-gate');
        const cancelBtn = document.getElementById('ps-btn-cancel-gate');
        if (cancelBtn) cancelBtn.hidden = isInitial && !this.hasLoadedInitialTrack;
        gate.hidden = false;
    }

    closeTrackGate() {
        document.getElementById('ps-track-gate').hidden = true;
    }

    loadUserFile(file) {
        if (this.currentBlobUrl) {
            try { URL.revokeObjectURL(this.currentBlobUrl); } catch (_) {}
        }
        const blobUrl = URL.createObjectURL(file);
        this.currentBlobUrl = blobUrl;

        const rawTitle = file.name.replace(/\.[^/.]+$/, '').replace(/[_]+/g, ' ').trim() || 'Audio Track';
        const mb = (file.size / (1024 * 1024)).toFixed(1);

        this.applyTrackToPlayer({
            url: blobUrl,
            title: rawTitle,
            artist: 'Traccia Utente',
            fileName: file.name,
            sizeLabel: `${mb} MB`,
            isDemo: false
        });
    }

    loadDemoTrack() {
        this.applyTrackToPlayer({
            url: this.defaultDemoSrc || 'test-track.mp3',
            title: 'PIRATE ARCHIVE DEMO MIX',
            artist: 'QDG Pirate Radio',
            fileName: 'test-track.mp3',
            sizeLabel: '2.9 MB',
            isDemo: true
        });
    }

    applyTrackToPlayer(detail) {
        this.hasLoadedInitialTrack = true;

        if (this.audioEl) {
            try { this.audioEl.pause(); } catch (_) {}

            // Remove restrictive crossorigin on blob: or file:// so Web Audio API works cleanly
            if (detail.url.startsWith('blob:') || window.location.protocol === 'file:') {
                this.audioEl.removeAttribute('crossorigin');
            }
            this.audioEl.src = detail.url;
            this.audioEl.load();
        }

        // Update Top Navbar Indicator
        const navTrack = document.getElementById('ps-nav-track-label');
        if (navTrack) navTrack.textContent = `♪ ${detail.title}`;

        // Sync display elements across all 9 players automatically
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

        // Dispatch universal event for player-specific engines (Classic, AoM, Technics vinyl decoder, etc.)
        window.dispatchEvent(new CustomEvent('pirate:trackloaded', { detail }));

        this.closeTrackGate();
    }
}

window.addEventListener('DOMContentLoaded', () => {
    window.pirateShell = new PirateMobilePlayerShell();
});
