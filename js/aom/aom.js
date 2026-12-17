/**
 * ============================================================================
 * AGE OF MYTHOLOGY FOR WINDOWS MEDIA PLAYER 7 (2002) — js/aom/aom.js
 * Pure Early-2000s Single Central Skin Reconstruction (The Skins Factory)
 *
 * - Single centered Anubis Head graphic (mainView 282x397)
 * - Pixel-perfect curved collar button hitmap via anubishead_buttons_map.png
 * - Classic Windows 2000 floating yellow pixel tooltip (#ffffe1)
 * - 14-Frame embossed golden Age of Mythology Iris Shutter (shutter_strip.png)
 * - 5-Frame audio-reactive blazing Eyes of Anubis (eyes_strip.png)
 * - 18-Frame curved left golden tusk Volume & 13-Frame right tusk Seek
 * - Authentic 2002 WMP7 Visualizations inside Anubis's Crimson Orb (Fire Bars
 *   with falling peak-hold caps, Ambience Solar Rings, Musical Scope)
 * - Authentic frameless WMP7 satellite popups (eqView, plView, contentView,
 *   videoView + sliding vid_drawer) hidden on startup and toggled strictly
 *   from the sculpted buttons on Anubis, draggable like desktop WMP7 windows
 * ============================================================================
 */

const AOM_EQ_BANDS = [
    { freq: 31,    left: 38,  label: '31hz'  },
    { freq: 63,    left: 55,  label: '63hz'  },
    { freq: 125,   left: 72,  label: '125hz' },
    { freq: 250,   left: 89,  label: '250hz' },
    { freq: 500,   left: 105, label: '500hz' },
    { freq: 1000,  left: 122, label: '1khz'  },
    { freq: 2000,  left: 139, label: '2khz'  },
    { freq: 4000,  left: 156, label: '4khz'  },
    { freq: 8000,  left: 173, label: '8khz'  },
    { freq: 16000, left: 190, label: '16khz' }
];

const AOM_EQ_PRESETS = [
    { name: 'Pharaoh Gold', gains: [ 8,  6,  3,  0, -1,  2,  4,  6,  7,  8] },
    { name: 'Rock',         gains: [ 7,  5,  1, -2, -1,  2,  5,  7,  8,  8] },
    { name: 'Techno',       gains: [10,  8,  3, -2, -2,  1,  4,  7,  9,  9] },
    { name: 'Classical',    gains: [ 3,  2,  0,  1,  2,  2,  1,  3,  5,  6] },
    { name: 'Flat',         gains: [ 0,  0,  0,  0,  0,  0,  0,  0,  0,  0] }
];

// Exact WMP7 tooltips & button IDs from aom.wms L64-75 (CORS-free 278x126 RLE pixel hitmap)
const ANUBIS_BUTTON_BY_CODE = [
    null,
    { id: 'play',  tip: 'Play' },
    { id: 'stop',  tip: 'Stop' },
    { id: 'prev',  tip: 'Previous' },
    { id: 'next',  tip: 'Next' },
    { id: 'full',  tip: 'Video & Settings Drawer' },
    { id: 'min',   tip: 'Toggle Shutter' },
    { id: 'close', tip: 'Close Sub-Windows' },
    { id: 'open',  tip: 'Open File' },
    { id: 'eq',    tip: 'Equalizer Settings' },
    { id: 'pl',    tip: 'Playlist' },
    { id: 'vis',   tip: 'Visual Effects' }
];
const ANUBIS_COLLAR_RLE = "1:8,0:266,11:4,1:9,0:264,11:5,1:10,0:262,11:6,1:12,0:259,11:7,1:13,0:256,11:9,0:1,1:13,0:253,11:10,0:2,1:15,0:250,11:11,0:2,1:16,0:247,11:13,0:2,1:18,0:244,11:14,0:2,1:20,0:240,11:16,0:3,1:21,0:236,11:17,0:4,1:23,0:233,11:18,0:4,1:25,0:229,11:20,0:5,1:26,0:224,11:22,0:6,1:29,0:218,11:25,0:6,1:29,0:217,11:26,0:6,1:30,0:215,11:27,0:7,1:29,0:214,11:27,0:8,1:30,0:212,11:28,0:8,1:30,0:211,11:29,0:9,1:30,0:210,11:28,0:10,1:31,0:208,11:29,0:10,1:31,0:208,11:29,0:11,1:31,0:206,11:29,0:12,1:31,0:206,11:29,0:13,1:31,0:204,11:29,0:14,1:31,0:204,11:29,0:14,1:32,0:202,11:30,0:15,1:31,0:202,11:29,0:16,1:32,0:200,11:30,0:17,1:32,0:199,11:29,0:18,1:32,0:198,11:30,0:18,1:33,0:197,11:30,0:19,1:32,0:196,11:30,0:20,1:33,0:195,11:30,0:21,1:32,0:194,11:30,0:22,1:33,0:193,11:30,0:23,1:33,0:191,11:30,0:24,1:31,2:2,0:190,10:1,11:30,0:25,1:28,2:5,0:189,10:3,11:27,0:26,1:26,2:8,0:187,10:6,11:25,0:27,1:17,2:5,1:1,2:11,0:185,10:9,11:1,10:5,11:16,0:28,1:13,2:21,0:184,10:20,11:12,0:29,1:9,2:25,0:182,10:24,11:8,0:31,1:7,2:27,0:181,10:25,11:6,0:32,1:7,2:27,0:180,10:26,11:6,0:33,1:6,2:28,0:178,10:27,11:5,0:34,1:6,2:29,0:176,10:28,11:5,0:35,1:5,2:30,0:175,10:28,11:4,0:36,1:5,2:30,0:174,10:29,11:4,0:36,1:4,2:32,0:172,10:31,11:3,0:37,1:3,2:33,0:170,10:32,11:2,0:38,1:3,2:34,0:169,10:32,11:2,0:39,1:2,2:35,0:167,10:33,11:1,0:40,1:2,2:36,0:165,10:34,11:1,0:41,1:1,2:37,0:163,10:35,0:42,1:1,2:38,0:162,10:35,0:43,2:39,0:160,10:35,0:44,2:39,3:1,0:158,10:36,0:45,2:37,3:3,0:156,10:36,0:46,2:35,3:6,0:154,9:3,10:34,0:47,2:33,3:8,0:151,9:6,10:32,0:49,2:23,3:6,2:1,3:11,0:149,9:9,10:1,9:6,10:22,0:50,2:21,3:21,0:147,9:19,10:20,0:51,2:19,3:23,0:145,9:21,10:18,0:53,2:17,3:26,0:141,9:24,10:16,0:54,2:16,3:29,0:138,9:26,10:15,0:55,2:15,3:30,0:136,9:27,10:14,0:57,2:13,3:33,0:132,9:30,10:12,0:59,2:12,3:34,0:130,9:31,10:11,0:60,2:12,3:36,0:127,9:32,10:11,0:61,2:10,3:37,4:1,0:125,9:34,10:9,0:63,2:9,3:36,4:3,0:122,9:36,10:8,0:65,2:8,3:35,4:7,0:117,8:3,9:35,10:7,0:67,2:7,3:34,4:9,0:115,8:5,9:34,10:6,0:69,2:6,3:33,4:12,0:111,8:8,9:33,10:5,0:71,2:5,3:32,4:14,0:108,8:11,9:32,10:4,0:73,2:4,3:30,4:18,0:105,8:14,9:30,10:3,0:75,2:3,3:28,4:21,0:102,8:18,9:28,10:2,0:77,2:2,3:27,4:24,0:98,8:21,9:27,10:1,0:79,2:1,3:27,4:26,0:94,8:23,9:27,0:82,3:25,4:29,0:91,8:25,9:24,0:85,3:23,4:31,0:88,8:28,9:22,0:87,3:22,4:31,0:87,8:29,9:21,0:89,3:21,4:31,0:87,8:29,9:20,0:92,3:19,4:32,0:86,8:29,9:18,0:96,3:17,4:32,0:85,8:30,9:17,0:98,3:16,4:33,0:84,8:30,9:15,0:102,3:14,4:33,0:84,8:30,9:13,0:106,3:11,4:34,0:83,8:32,9:11,0:110,3:8,4:35,0:82,8:32,9:8,0:116,3:6,4:34,0:81,8:32,9:7,0:119,3:5,4:34,0:81,8:32,9:5,0:123,3:3,4:35,0:79,8:33,9:2,0:127,3:2,4:35,0:79,8:33,9:1,0:130,4:35,0:78,8:33,0:134,4:34,0:77,8:31,0:137,4:34,0:75,8:31,0:140,4:33,0:74,8:29,0:143,4:34,0:69,8:31,0:145,4:34,0:66,8:32,0:147,4:33,0:65,8:32,0:150,4:32,5:2,0:56,7:5,8:31,0:153,4:31,5:7,0:46,7:10,8:30,0:155,4:30,5:12,0:36,7:15,8:29,0:157,4:29,5:17,0:26,7:20,8:28,0:160,4:27,5:19,0:2,6:1,0:2,6:17,0:3,7:19,8:26,0:163,4:26,5:19,0:2,6:20,0:3,7:19,8:25,0:165,4:26,5:18,0:2,6:20,0:3,7:18,8:25,0:168,4:23,5:19,0:2,6:20,0:3,7:19,8:22,0:171,4:22,5:19,0:2,6:20,0:3,7:19,8:21,0:174,4:20,5:19,0:2,6:20,0:3,7:19,8:19,0:177,4:19,5:18,0:3,6:20,0:4,7:18,8:17,0:181,4:16,5:19,0:3,6:20,0:4,7:19,8:15,0:184,4:13,5:20,0:3,6:20,0:4,7:20,8:8,0:192,4:11,5:20,0:3,6:20,0:4,7:20,8:8,0:194,4:8,5:21,0:3,6:20,0:4,7:21,8:7,0:196,4:5,5:22,0:3,6:20,0:4,7:22,8:4,0:200,4:3,5:21,0:4,6:20,0:5,7:21,8:2,0:204,5:22,0:4,6:20,0:5,7:21,0:209,5:19,0:4,6:20,0:5,7:18,0:215,5:16,0:4,6:20,0:5,7:15,0:221,5:12,0:5,6:20,0:6,7:11,0:228,5:8,0:5,6:20,0:6,7:7,0:236,5:4,0:5,6:20,0:6,7:3,0:249,6:20,0:129";

const AOM_CODEX_SECTIONS = {
    enter:   { count: 3,  fullBgPrefix: 'assets/aom/c_aom_',   wideUnits: false, headerBanner: null,                         artPrefix: null,                 isScreenshot: false },
    concept: { count: 10, fullBgPrefix: null,                  wideUnits: false, headerBanner: 'assets/aom/c_concept_text.jpg', artPrefix: 'assets/aom/c_art_', isScreenshot: false },
    units:   { count: 5,  fullBgPrefix: 'assets/aom/c_units_', wideUnits: true,  headerBanner: null,                         artPrefix: null,                 isScreenshot: false },
    ss:      { count: 8,  fullBgPrefix: null,                  wideUnits: false, headerBanner: 'assets/aom/c_ss_text.jpg',      artPrefix: 'assets/aom/c_ss_',  isScreenshot: true  },
    web:     { count: 1,  fullBgPrefix: null,                  wideUnits: false, headerBanner: 'assets/aom/c_web_text.jpg',     artPrefix: null,                 isScreenshot: false }
};

const AOM_SOUNDTRACKS = [
    { title: 'A Cat Named Mittens',               artist: 'Stephen Rippy',  duration: '03:42', offset: 0,   customUrl: null },
    { title: 'Eat Your Potatoes',                 artist: 'Kevin McMullan', duration: '03:18', offset: 24,  customUrl: null },
    { title: 'Chocolate Outline',                 artist: 'Stephen Rippy',  duration: '03:54', offset: 52,  customUrl: null },
    { title: 'Never Mind The Slacks And Bashers', artist: 'Kevin McMullan', duration: '04:05', offset: 80,  customUrl: null },
    { title: 'Flavor Cats (In The Shade)',        artist: 'Stephen Rippy',  duration: '03:29', offset: 108, customUrl: null },
    { title: 'Prostagma (Atlantis Dub)',          artist: 'Ensemble Audio', duration: '04:12', offset: 134, customUrl: null },
    { title: 'The Ballad Of Ace LeBlanc',         artist: 'Stephen Rippy',  duration: '03:48', offset: 160, customUrl: null }
];

class AgeOfMythologyWmp7Skin {
    constructor() {
        this.audioEl = document.getElementById('aom-audio');
        this.fileInput = document.getElementById('aom-file-input');
        this.tooltipEl = document.getElementById('wmp7-tooltip');

        // Web Audio API DSP
        this.audioCtx = null;
        this.sourceNode = null;
        this.eqNodes = [];
        this.masterGain = null;
        this.analyser = null;

        // Player State
        this.isPlaying = false;
        this.volume = 0.85;
        this.currentTrackIdx = 0;
        this.shuffleOn = false;

        // Anubis Skin State
        this.shutterClosed = true; // Animates open on startup just like mainStartUp()
        this.shutterFrame = 0;
        this.shutterTimer = null;
        this.eyeFrame = 0;
        this.orbVisOpen = false;
        this.visModeIdx = 0; // 0 = WMP7 Fire Bars, 1 = Ambience Scarab, 2 = WMP7 Scope
        this.visModes = ['firebars', 'ambience', 'scope'];

        // Peak-hold array for classic 2002 WMP7 Fire Bars visualization
        this.peakCaps = new Float32Array(32);
        this.peakVel = new Float32Array(32);

        // Equalizer & Video Settings State
        this.currentPresetIdx = 0;
        this.currentGains = [...AOM_EQ_PRESETS[0].gains];
        this.eqKnobs = [];
        this.vidDrawerOpen = true;
        this.drawerParams = { contrast: 0, brightness: 0, hue: 0, saturation: 0 };

        // Codex State
        this.codexSection = null;
        this.codexPageIdx = 1;

        // Canvases
        this.orbCanvas = document.getElementById('anubis-orb-canvas');
        this.orbCtx = this.orbCanvas.getContext('2d');
        this.vidCanvas = document.getElementById('aom-video-canvas');
        this.vidCtx = this.vidCanvas.getContext('2d');

        this.freqData = new Uint8Array(256);
        this.timeData = new Uint8Array(256);
        this.topZ = 45;

        this.init();
    }

    init() {
        this.initWin2000Tooltips();
        this.initAnubisCollarHitmap();
        this.initShutterAndJewel();
        this.initCurvedTuskSliders();
        this.initOrbControls();
        this.initPopupWindowsAndDragging();
        this.init10BandEqualizer();
        this.initVideoDrawer();
        this.initCodexViewer();
        this.initPlaylistAndFileOpen();
        this.initAudioEventsAndHotkeys();

        // Authentic mainStartUp() opening golden shutter doors
        setTimeout(() => this.animateShutter(false), 280);

        requestAnimationFrame((ts) => this.renderLoop(ts));
    }

    /* ========================================================================
       1. CLASSIC WINDOWS 2000 / WMP7 FLOATING PIXEL TOOLTIP
       ======================================================================== */
    initWin2000Tooltips() {
        document.querySelectorAll('[data-wmp-tip]').forEach((el) => {
            el.addEventListener('pointerenter', (e) => {
                const text = el.getAttribute('data-wmp-tip');
                if (text) this.showTooltip(text, e.clientX, e.clientY);
            });
            el.addEventListener('pointermove', (e) => {
                const text = el.getAttribute('data-wmp-tip');
                if (text) this.moveTooltip(e.clientX, e.clientY, text);
            });
            el.addEventListener('pointerleave', () => this.hideTooltip());
        });
    }

    showTooltip(text, x, y) {
        this.tooltipEl.textContent = text;
        this.tooltipEl.hidden = false;
        this.moveTooltip(x, y);
    }

    moveTooltip(x, y, text) {
        if (text) this.tooltipEl.textContent = text;
        if (this.tooltipEl.hidden) return;
        const left = Math.min(window.innerWidth - 150, x + 14);
        const top = Math.min(window.innerHeight - 28, y + 18);
        this.tooltipEl.style.left = `${left}px`;
        this.tooltipEl.style.top = `${top}px`;
    }

    hideTooltip() {
        this.tooltipEl.hidden = true;
    }

    /* ========================================================================
       2. WEB AUDIO API 10-BAND BIQUAD GRAPH
       ======================================================================== */
    ensureAudioContext() {
        if (window.location.protocol === 'file:' && !this.audioEl.src.startsWith('blob:')) {
            // Avoid file:// MediaElementSource silence restriction when opened directly from Finder
            this.fileProtocolDirectAudio = true;
            return;
        }
        this.fileProtocolDirectAudio = false;
        if (!this.audioCtx) {
            const AudioCtx = window.AudioContext || window.webkitAudioContext;
            this.audioCtx = new AudioCtx();

            this.sourceNode = this.audioCtx.createMediaElementSource(this.audioEl);

            this.eqNodes = AOM_EQ_BANDS.map((band, idx) => {
                const f = this.audioCtx.createBiquadFilter();
                f.type = idx === 0 ? 'lowshelf' : (idx === AOM_EQ_BANDS.length - 1 ? 'highshelf' : 'peaking');
                f.frequency.value = band.freq;
                f.Q.value = 1.4;
                f.gain.value = this.currentGains[idx];
                return f;
            });

            this.masterGain = this.audioCtx.createGain();
            this.masterGain.gain.value = this.volume;

            this.analyser = this.audioCtx.createAnalyser();
            this.analyser.fftSize = 512;
            this.analyser.smoothingTimeConstant = 0.78;
            this.freqData = new Uint8Array(this.analyser.frequencyBinCount);
            this.timeData = new Uint8Array(this.analyser.frequencyBinCount);

            let prev = this.sourceNode;
            this.eqNodes.forEach((n) => {
                prev.connect(n);
                prev = n;
            });
            prev.connect(this.masterGain);
            this.masterGain.connect(this.analyser);
            this.analyser.connect(this.audioCtx.destination);
        }

        if (this.audioCtx.state === 'suspended') {
            this.audioCtx.resume();
        }
    }

    /* ========================================================================
       3. PIXEL-PERFECT CURVED GOLDEN COLLAR HITMAP (anubishead_buttons_map.png)
       ======================================================================== */
    initAnubisCollarHitmap() {
        const hitCanvas = document.getElementById('anubis-buttons-hit-canvas');
        const overlay = document.getElementById('anubis-buttons-overlay');

        // Decode 278x126 exact pixel hitmap instantly (works on both file:// and http://)
        const pixelGrid = new Uint8Array(278 * 126);
        let writePos = 0;
        ANUBIS_COLLAR_RLE.split(',').forEach((pair) => {
            const [codeStr, lenStr] = pair.split(':');
            const code = Number(codeStr);
            const len = Number(lenStr);
            pixelGrid.fill(code, writePos, writePos + len);
            writePos += len;
        });

        let hoveredBtn = null;
        let isPressed = false;

        const getButtonAtEvent = (e) => {
            const rect = hitCanvas.getBoundingClientRect();
            const x = Math.floor(((e.clientX - rect.left) / rect.width) * 278);
            const y = Math.floor(((e.clientY - rect.top) / rect.height) * 126);
            if (x < 0 || y < 0 || x >= 278 || y >= 126) return null;
            const code = pixelGrid[y * 278 + x];
            return ANUBIS_BUTTON_BY_CODE[code] || null;
        };

        const renderOverlay = () => {
            if (!hoveredBtn) {
                overlay.style.backgroundImage = 'none';
                hitCanvas.style.cursor = 'default';
                return;
            }
            hitCanvas.style.cursor = 'pointer';

            if (hoveredBtn.id === 'play' && this.isPlaying) {
                const sprite = isPressed ? 'btn_pause_down.png' : 'btn_pause_hov.png';
                overlay.style.backgroundImage = `url('assets/aom/${sprite}')`;
                overlay.style.backgroundSize = '45px 62px';
                overlay.style.backgroundPosition = '0 0';
            } else {
                const state = isPressed ? 'down' : 'hov';
                overlay.style.backgroundImage = `url('assets/aom/btn_${state}_${hoveredBtn.id}.png')`;
                overlay.style.backgroundSize = '278px 126px';
                overlay.style.backgroundPosition = '0 0';
            }
        };

        hitCanvas.addEventListener('pointermove', (e) => {
            const found = getButtonAtEvent(e);
            const prevId = hoveredBtn ? hoveredBtn.id : null;
            const nextId = found ? found.id : null;
            hoveredBtn = found;
            if (prevId !== nextId) renderOverlay();

            if (found) {
                const label = (found.id === 'play' && this.isPlaying) ? 'Pause' : found.tip;
                this.showTooltip(label, e.clientX, e.clientY);
            } else {
                this.hideTooltip();
            }
        });

        hitCanvas.addEventListener('pointerdown', (e) => {
            hoveredBtn = getButtonAtEvent(e);
            if (hoveredBtn) {
                isPressed = true;
                renderOverlay();
            }
        });

        window.addEventListener('pointerup', () => {
            if (isPressed) {
                isPressed = false;
                renderOverlay();
            }
        });

        hitCanvas.addEventListener('pointerleave', () => {
            hoveredBtn = null;
            isPressed = false;
            renderOverlay();
            this.hideTooltip();
        });

        hitCanvas.addEventListener('click', (e) => {
            const target = getButtonAtEvent(e);
            if (!target) return;
            this.handleCollarButton(target.id);
        });
    }

    handleCollarButton(id) {
        switch (id) {
            case 'play':  this.togglePlay(); break;
            case 'stop':  this.stopPlayback(); break;
            case 'prev':  this.selectTrack(this.currentTrackIdx - 1, true); break;
            case 'next':  this.selectTrack(this.getNextTrackIndex(), true); break;
            case 'full':  this.togglePopupView('wmp7-video-view', 'left'); break;
            case 'min':   this.toggleShutter(); break;
            case 'close': this.closeAllPopups(); this.stopPlayback(); break;
            case 'open':  this.fileInput.click(); break;
            case 'eq':    this.togglePopupView('wmp7-eq-view', 'right-top'); break;
            case 'pl':    this.togglePopupView('wmp7-pl-view', 'right-bottom'); break;
            case 'vis':   this.toggleOrbVisualizer(); break;
        }
    }

    /* ========================================================================
       4. 14-FRAME GOLDEN IRIS SHUTTER & RUBY COLLAR JEWEL
       ======================================================================== */
    initShutterAndJewel() {
        const jewelBtn = document.getElementById('btn-anubis-jewel');
        const doorsEl = document.getElementById('anubis-shutter-doors');

        jewelBtn.addEventListener('click', () => this.toggleShutter());
        doorsEl.addEventListener('click', () => {
            if (this.shutterClosed) this.animateShutter(false);
        });
    }

    toggleShutter() {
        this.animateShutter(!this.shutterClosed);
    }

    animateShutter(closeTarget) {
        this.shutterClosed = closeTarget;
        const doorsEl = document.getElementById('anubis-shutter-doors');
        const jewelBtn = document.getElementById('btn-anubis-jewel');
        const targetFrame = closeTarget ? 0 : 13;

        doorsEl.classList.toggle('is-closed', closeTarget);
        jewelBtn.setAttribute('data-wmp-tip', closeTarget ? 'Open Shutter' : 'Close Shutter');

        if (this.shutterTimer) clearInterval(this.shutterTimer);
        this.shutterTimer = setInterval(() => {
            if (this.shutterFrame === targetFrame) {
                clearInterval(this.shutterTimer);
                this.shutterTimer = null;
                return;
            }
            this.shutterFrame += this.shutterFrame < targetFrame ? 1 : -1;
            doorsEl.style.backgroundPosition = `${-this.shutterFrame * 198}px 0`;
        }, 28);
    }

    /* ========================================================================
       5. CURVED GOLDEN TUSK SLIDERS (18-FRAME VOL & 13-FRAME SEEK)
       ======================================================================== */
    initCurvedTuskSliders() {
        const volEl = document.getElementById('anubis-vol-slider');
        const seekEl = document.getElementById('anubis-seek-slider');

        this.updateVolumeUI(this.volume);

        let draggingVol = false;
        const applyVol = (e) => {
            const rect = volEl.getBoundingClientRect();
            const px = ((e.clientX - rect.left) / rect.width) * 51;
            const py = ((e.clientY - rect.top) / rect.height) * 41;
            // vol_map.gif: 0% at bottom-right (46,36) -> 100% at top-left (4,6)
            const dot = (px - 46) * (-42) + (py - 36) * (-30);
            const norm = Math.max(0, Math.min(1, dot / (42 * 42 + 30 * 30)));
            this.setVolume(norm);
            this.moveTooltip(e.clientX, e.clientY, `Volume - [${Math.round(norm * 100)}%]`);
        };

        volEl.addEventListener('pointerdown', (e) => {
            draggingVol = true;
            volEl.classList.add('dragging');
            volEl.setPointerCapture(e.pointerId);
            applyVol(e);
        });
        volEl.addEventListener('pointermove', (e) => {
            if (draggingVol) applyVol(e);
        });
        volEl.addEventListener('pointerup', () => {
            draggingVol = false;
            volEl.classList.remove('dragging');
        });
        volEl.addEventListener('wheel', (e) => {
            e.preventDefault();
            this.setVolume(Math.max(0, Math.min(1, this.volume + (e.deltaY < 0 ? 0.05 : -0.05))));
        }, { passive: false });

        let draggingSeek = false;
        const applySeek = (e) => {
            const rect = seekEl.getBoundingClientRect();
            const px = ((e.clientX - rect.left) / rect.width) * 53;
            const py = ((e.clientY - rect.top) / rect.height) * 41;
            // seek_map.gif: 0% at bottom-left (4,36) -> 100% at top-right (48,4)
            const dot = (px - 4) * 44 + (py - 36) * (-32);
            const norm = Math.max(0, Math.min(1, dot / (44 * 44 + 32 * 32)));
            if (this.audioEl.duration && isFinite(this.audioEl.duration)) {
                this.audioEl.currentTime = norm * this.audioEl.duration;
            }
            this.updateSeekSprite(norm);
        };

        seekEl.addEventListener('pointerdown', (e) => {
            draggingSeek = true;
            seekEl.classList.add('dragging');
            seekEl.setPointerCapture(e.pointerId);
            applySeek(e);
        });
        seekEl.addEventListener('pointermove', (e) => {
            if (draggingSeek) applySeek(e);
        });
        seekEl.addEventListener('pointerup', () => {
            draggingSeek = false;
            seekEl.classList.remove('dragging');
        });
    }

    setVolume(val) {
        this.volume = Math.max(0, Math.min(1, val));
        if (this.masterGain && this.audioCtx) {
            this.masterGain.gain.setTargetAtTime(this.volume, this.audioCtx.currentTime, 0.015);
        } else {
            this.audioEl.volume = this.volume;
        }
        this.updateVolumeUI(this.volume);
    }

    updateVolumeUI(val) {
        const volEl = document.getElementById('anubis-vol-slider');
        const pct = Math.round(val * 100);
        const frame = Math.min(17, Math.max(0, Math.round(val * 17)));
        volEl.style.backgroundPosition = `${-frame * 51}px 0`;
        volEl.setAttribute('data-wmp-tip', `Volume - [${pct}%]`);
    }

    updateSeekSprite(norm) {
        const seekEl = document.getElementById('anubis-seek-slider');
        const frame = Math.min(12, Math.max(0, Math.round(norm * 12)));
        seekEl.style.backgroundPosition = `${-frame * 53}px 0`;
    }

    /* ========================================================================
       6. CRIMSON ORB LOGO & WMP7 VISUALIZER ARROWS
       ======================================================================== */
    initOrbControls() {
        document.getElementById('btn-anubis-logo').addEventListener('click', () => {
            this.togglePopupView('wmp7-content-view', 'left');
        });

        document.getElementById('btn-orb-vis-prev').addEventListener('click', () => {
            if (!this.orbVisOpen) this.toggleOrbVisualizer(true);
            this.visModeIdx = (this.visModeIdx - 1 + this.visModes.length) % this.visModes.length;
        });

        document.getElementById('btn-orb-vis-next').addEventListener('click', () => {
            if (!this.orbVisOpen) this.toggleOrbVisualizer(true);
            this.visModeIdx = (this.visModeIdx + 1) % this.visModes.length;
        });
    }

    toggleOrbVisualizer(force) {
        if (this.shutterClosed) this.animateShutter(false);
        this.orbVisOpen = typeof force === 'boolean' ? force : !this.orbVisOpen;
        document.getElementById('anubis-orb-vis-mask').classList.toggle('visible', this.orbVisOpen);
        document.getElementById('btn-anubis-logo').classList.toggle('hidden', this.orbVisOpen);
    }

    /* ========================================================================
       7. FLOATING WMP7 SATELLITE POPUP VIEWS (DRAGGABLE & DOCKED ON DEMAND)
       ======================================================================== */
    initPopupWindowsAndDragging() {
        document.querySelectorAll('[data-close-view]').forEach((btn) => {
            btn.addEventListener('click', () => {
                const viewEl = document.getElementById(btn.dataset.closeView);
                if (viewEl) viewEl.hidden = true;
                this.hideTooltip();
            });
        });

        document.querySelectorAll('.wmp7-popup').forEach((pop) => {
            pop.addEventListener('pointerdown', () => {
                this.topZ++;
                pop.style.zIndex = String(this.topZ);
            });
        });

        // Draggable WMP7 Frameless Skin Windows
        document.querySelectorAll('[data-drag-target]').forEach((handle) => {
            let dragging = false;
            let startX = 0;
            let startY = 0;
            let origLeft = 0;
            let origTop = 0;

            handle.addEventListener('pointerdown', (e) => {
                const win = document.getElementById(handle.dataset.dragTarget);
                if (!win) return;
                dragging = true;
                const rect = win.getBoundingClientRect();
                startX = e.clientX;
                startY = e.clientY;
                origLeft = rect.left;
                origTop = rect.top;
                handle.setPointerCapture(e.pointerId);
            });

            handle.addEventListener('pointermove', (e) => {
                if (!dragging) return;
                const win = document.getElementById(handle.dataset.dragTarget);
                if (!win) return;
                const nx = Math.max(4, Math.min(window.innerWidth - 120, origLeft + (e.clientX - startX)));
                const ny = Math.max(42, Math.min(window.innerHeight - 80, origTop + (e.clientY - startY)));
                win.style.left = `${nx}px`;
                win.style.top = `${ny}px`;
            });

            handle.addEventListener('pointerup', () => {
                dragging = false;
            });
        });

        // Resizable plView bottom-right corner (f_resizer.png)
        const resizer = document.getElementById('pl-resizer-grip');
        const plWin = document.getElementById('wmp7-pl-view');
        if (resizer && plWin) {
            let resizing = false;
            let sx = 0, sy = 0, sw = 0, sh = 0;
            resizer.addEventListener('pointerdown', (e) => {
                resizing = true;
                sx = e.clientX;
                sy = e.clientY;
                sw = plWin.offsetWidth;
                sh = plWin.offsetHeight;
                resizer.setPointerCapture(e.pointerId);
                e.stopPropagation();
            });
            resizer.addEventListener('pointermove', (e) => {
                if (!resizing) return;
                plWin.style.width = `${Math.max(360, sw + (e.clientX - sx))}px`;
                plWin.style.height = `${Math.max(280, sh + (e.clientY - sy))}px`;
            });
            resizer.addEventListener('pointerup', () => {
                resizing = false;
            });
        }
    }

    togglePopupView(viewId, anchorSide) {
        const win = document.getElementById(viewId);
        if (!win) return;

        if (!win.hidden) {
            win.hidden = true;
            return;
        }

        win.hidden = false;
        this.topZ++;
        win.style.zIndex = String(this.topZ);

        // Position cleanly adjacent to the central Anubis graphic on first open
        if (!win.dataset.positioned) {
            const anubisRect = document.getElementById('wmp7-anubis-skin').getBoundingClientRect();
            const vw = window.innerWidth;
            const vh = window.innerHeight;
            let left = (vw - win.offsetWidth) / 2;
            let top = Math.max(54, (vh - win.offsetHeight) / 2);

            if (vw > 960) {
                if (anchorSide === 'right-top') {
                    left = Math.min(vw - 290, anubisRect.right + 18);
                    top = Math.max(54, anubisRect.top + 8);
                } else if (anchorSide === 'right-bottom') {
                    left = Math.min(vw - 435, anubisRect.right + 18);
                    top = Math.min(vh - 310, Math.max(54, anubisRect.bottom - 296));
                } else if (anchorSide === 'left') {
                    left = Math.max(14, anubisRect.left - win.offsetWidth - 18);
                    top = Math.max(54, anubisRect.top + 20);
                }
            }

            win.style.left = `${Math.round(left)}px`;
            win.style.top = `${Math.round(top)}px`;
            win.dataset.positioned = 'true';
        }
    }

    closeAllPopups() {
        document.querySelectorAll('.wmp7-popup').forEach((p) => { p.hidden = true; });
    }

    /* ========================================================================
       8. 10-BAND EQUALIZER (eqView 241x184)
       ======================================================================== */
    init10BandEqualizer() {
        const host = document.getElementById('aom-eq-sliders-host');
        host.innerHTML = '';
        const minY = 5;
        const maxY = 71;
        const gainToY = (g) => minY + ((14 - g) / 28) * (maxY - minY);

        AOM_EQ_BANDS.forEach((band, idx) => {
            const slot = document.createElement('div');
            slot.className = 'aom-eq-band-slot';
            slot.style.left = `${band.left}px`;
            slot.setAttribute('data-wmp-tip', band.label);

            const knob = document.createElement('div');
            knob.className = 'aom-eq-knob';
            knob.style.top = `${gainToY(this.currentGains[idx])}px`;

            slot.appendChild(knob);
            host.appendChild(slot);
            this.eqKnobs.push({ slot, knob, band, gainToY });

            let dragging = false;
            const updateFromEvent = (e) => {
                const rect = slot.getBoundingClientRect();
                const relY = Math.max(0, Math.min(1, (e.clientY - rect.top) / rect.height));
                const gainDb = Math.round(14 - relY * 28);
                this.setEqBandGain(idx, gainDb);
                this.moveTooltip(e.clientX, e.clientY, `${band.label} (${gainDb > 0 ? '+' : ''}${gainDb} dB)`);
            };

            slot.addEventListener('pointerenter', (e) => this.showTooltip(band.label, e.clientX, e.clientY));
            slot.addEventListener('pointerleave', () => this.hideTooltip());
            slot.addEventListener('pointerdown', (e) => {
                dragging = true;
                slot.setPointerCapture(e.pointerId);
                updateFromEvent(e);
            });
            slot.addEventListener('pointermove', (e) => {
                if (dragging) updateFromEvent(e);
            });
            slot.addEventListener('pointerup', () => {
                dragging = false;
            });
        });

        document.getElementById('btn-eq-reset').addEventListener('click', () => {
            this.currentPresetIdx = AOM_EQ_PRESETS.length - 1;
            this.applyEqPreset(this.currentPresetIdx);
        });

        document.getElementById('btn-eq-prev').addEventListener('click', () => {
            this.currentPresetIdx = (this.currentPresetIdx - 1 + AOM_EQ_PRESETS.length) % AOM_EQ_PRESETS.length;
            this.applyEqPreset(this.currentPresetIdx);
        });

        document.getElementById('btn-eq-next').addEventListener('click', () => {
            this.currentPresetIdx = (this.currentPresetIdx + 1) % AOM_EQ_PRESETS.length;
            this.applyEqPreset(this.currentPresetIdx);
        });
    }

    setEqBandGain(idx, gainDb) {
        const clamped = Math.max(-14, Math.min(14, gainDb));
        this.currentGains[idx] = clamped;
        const item = this.eqKnobs[idx];
        if (item) item.knob.style.top = `${item.gainToY(clamped)}px`;
        if (this.eqNodes[idx] && this.audioCtx) {
            this.eqNodes[idx].gain.setTargetAtTime(clamped, this.audioCtx.currentTime, 0.02);
        }
        document.getElementById('aom-eq-preset-name').textContent = 'Custom';
    }

    applyEqPreset(presetIdx) {
        const preset = AOM_EQ_PRESETS[presetIdx];
        if (!preset) return;
        preset.gains.forEach((g, idx) => {
            this.currentGains[idx] = g;
            const item = this.eqKnobs[idx];
            if (item) item.knob.style.top = `${item.gainToY(g)}px`;
            if (this.eqNodes[idx] && this.audioCtx) {
                this.eqNodes[idx].gain.setTargetAtTime(g, this.audioCtx.currentTime, 0.025);
            }
        });
        document.getElementById('aom-eq-preset-name').textContent = preset.name;
    }

    /* ========================================================================
       9. VIDEO VIEW & SLIDING SANDSTONE SETTINGS DRAWER (videoView)
       ======================================================================== */
    initVideoDrawer() {
        const drawer = document.getElementById('aom-vid-drawer');
        const btn = document.getElementById('btn-toggle-vid-drawer');

        btn.addEventListener('click', () => {
            this.vidDrawerOpen = !this.vidDrawerOpen;
            drawer.classList.toggle('retracted', !this.vidDrawerOpen);
            btn.setAttribute('data-wmp-tip', this.vidDrawerOpen ? 'Close Video Settings Drawer' : 'Open Video Settings Drawer');
        });

        document.querySelectorAll('.aom-drawer-slider-track').forEach((track) => {
            const param = track.dataset.param;
            let dragging = false;

            const update = (e) => {
                const rect = track.getBoundingClientRect();
                const norm = Math.max(0, Math.min(1, (e.clientX - rect.left) / rect.width));
                this.drawerParams[param] = norm * 2 - 1;
                const thumb = document.getElementById(`athumb-${param}`);
                if (thumb) thumb.style.left = `${norm * 100}%`;
                this.applyVideoFilters();
            };

            track.addEventListener('pointerdown', (e) => {
                dragging = true;
                track.setPointerCapture(e.pointerId);
                update(e);
            });
            track.addEventListener('pointermove', (e) => {
                if (dragging) update(e);
            });
            track.addEventListener('pointerup', () => {
                dragging = false;
            });
        });

        document.querySelectorAll('.aom-drawer-reset-hit').forEach((rBtn) => {
            rBtn.addEventListener('click', () => {
                const p = rBtn.dataset.reset;
                this.drawerParams[p] = 0;
                const thumb = document.getElementById(`athumb-${p}`);
                if (thumb) thumb.style.left = '50%';
                this.applyVideoFilters();
            });
        });
    }

    applyVideoFilters() {
        const c = 100 + Math.round(this.drawerParams.contrast * 45);
        const b = 100 + Math.round(this.drawerParams.brightness * 45);
        const h = Math.round(this.drawerParams.hue * 180);
        const s = 100 + Math.round(this.drawerParams.saturation * 80);
        const f = `contrast(${c}%) brightness(${b}%) hue-rotate(${h}deg) saturate(${s}%)`;

        this.vidCanvas.style.filter = f;
        this.orbCanvas.style.filter = f;
        document.getElementById('aom-vid-triad-bg').style.filter = f;
    }

    /* ========================================================================
       10. ENSEMBLE STUDIOS 2002 CODEX VIEWER (contentView)
       ======================================================================== */
    initCodexViewer() {
        document.querySelectorAll('.codex-menu-item').forEach((btn) => {
            btn.addEventListener('click', () => {
                this.codexSection = btn.dataset.csec;
                this.codexPageIdx = 1;
                document.getElementById('codex-main-menu').hidden = true;
                document.getElementById('codex-subpage').hidden = false;
                this.renderCodexPage();
            });
        });

        document.getElementById('btn-codex-menu').addEventListener('click', () => {
            this.codexSection = null;
            document.getElementById('codex-subpage').hidden = true;
            document.getElementById('codex-main-menu').hidden = false;
        });

        document.getElementById('btn-codex-back').addEventListener('click', () => {
            if (this.codexPageIdx > 1) {
                this.codexPageIdx--;
                this.renderCodexPage();
            }
        });

        document.getElementById('btn-codex-more').addEventListener('click', () => {
            const sec = AOM_CODEX_SECTIONS[this.codexSection];
            if (sec && this.codexPageIdx < sec.count) {
                this.codexPageIdx++;
                this.renderCodexPage();
            }
        });
    }

    renderCodexPage() {
        const sec = AOM_CODEX_SECTIONS[this.codexSection];
        if (!sec) return;

        const pageBg = document.getElementById('codex-page-bg');
        const banner = document.getElementById('codex-header-banner');
        const artFrame = document.getElementById('codex-artwork-frame');
        const linksBox = document.getElementById('codex-links-box');
        const btnBack = document.getElementById('btn-codex-back');
        const btnMore = document.getElementById('btn-codex-more');

        pageBg.classList.toggle('units-wide', Boolean(sec.wideUnits));
        pageBg.style.backgroundImage = sec.fullBgPrefix
            ? `url('${sec.fullBgPrefix}${this.codexPageIdx}.jpg')`
            : "url('assets/aom/c_all_back.jpg')";

        if (sec.headerBanner) {
            banner.hidden = false;
            banner.style.backgroundImage = `url('${sec.headerBanner}')`;
        } else {
            banner.hidden = true;
        }

        if (sec.artPrefix) {
            artFrame.hidden = false;
            artFrame.classList.toggle('is-screenshot', Boolean(sec.isScreenshot));
            artFrame.style.backgroundImage = `url('${sec.artPrefix}${this.codexPageIdx}.jpg')`;
        } else {
            artFrame.hidden = true;
        }

        const isWeb = this.codexSection === 'web';
        linksBox.hidden = !isWeb;
        btnBack.hidden = isWeb;
        btnMore.hidden = isWeb;
        btnBack.disabled = this.codexPageIdx <= 1;
        btnMore.disabled = this.codexPageIdx >= sec.count;
    }

    /* ========================================================================
       11. PLAYLIST VIEW (plView) & LOCAL AUDIO LOADER
       ======================================================================== */
    initPlaylistAndFileOpen() {
        this.renderPlaylist();

        const btnShuff = document.getElementById('btn-aom-shuffle');
        btnShuff.addEventListener('click', () => {
            this.shuffleOn = !this.shuffleOn;
            btnShuff.classList.toggle('active', this.shuffleOn);
            btnShuff.textContent = `Shuffle: ${this.shuffleOn ? 'On' : 'Off'}`;
        });

        document.getElementById('btn-aom-open-file').addEventListener('click', () => {
            this.fileInput.click();
        });

        this.fileInput.addEventListener('change', (e) => {
            const file = e.target.files && e.target.files[0];
            if (!file) return;
            const blobUrl = URL.createObjectURL(file);
            const cleanName = file.name.replace(/\.[^/.]+$/, '');

            AOM_SOUNDTRACKS.unshift({
                title: cleanName,
                artist: 'Local Audio',
                duration: '--:--',
                offset: 0,
                customUrl: blobUrl
            });

            this.renderPlaylist();
            this.selectTrack(0, true);
        });

        // Sync with Universal Pre-Execution Track Gate
        window.addEventListener('pirate:trackloaded', (e) => {
            const d = e.detail || {};
            if (!d.url) return;
            this.stopPlayback();
            AOM_SOUNDTRACKS.unshift({
                title: d.title || 'Loaded Track',
                artist: d.artist || 'Local Audio',
                duration: d.sizeLabel || '--:--',
                offset: 0,
                customUrl: d.url
            });
            this.currentTrackIdx = 0;
            this.renderPlaylist();
            document.getElementById('anubis-marquee-text').textContent = `${d.artist || 'Audio'} - ${d.title || 'Track'}`;
        });
    }

    renderPlaylist() {
        const container = document.getElementById('aom-playlist-rows');
        container.innerHTML = '';

        AOM_SOUNDTRACKS.forEach((tr, idx) => {
            const row = document.createElement('div');
            row.className = `aom-pl-row${idx === this.currentTrackIdx ? ' active' : ''}`;
            row.innerHTML = `
                <span>${tr.title}</span>
                <span>${tr.artist}</span>
                <span style="text-align:right;">${tr.duration}</span>
            `;
            row.addEventListener('click', () => this.selectTrack(idx, true));
            container.appendChild(row);
        });
    }

    getNextTrackIndex() {
        if (this.shuffleOn && AOM_SOUNDTRACKS.length > 1) {
            let r = this.currentTrackIdx;
            while (r === this.currentTrackIdx) r = Math.floor(Math.random() * AOM_SOUNDTRACKS.length);
            return r;
        }
        return (this.currentTrackIdx + 1) % AOM_SOUNDTRACKS.length;
    }

    selectTrack(idx, autoPlay = false) {
        this.currentTrackIdx = (idx + AOM_SOUNDTRACKS.length) % AOM_SOUNDTRACKS.length;
        const tr = AOM_SOUNDTRACKS[this.currentTrackIdx];

        document.querySelectorAll('.aom-pl-row').forEach((row, i) => {
            row.classList.toggle('active', i === this.currentTrackIdx);
        });

        document.getElementById('anubis-marquee-text').textContent = `${tr.artist} - ${tr.title}`;

        if (tr.customUrl) {
            if (this.audioEl.src !== tr.customUrl) this.audioEl.src = tr.customUrl;
            this.audioEl.currentTime = 0;
        } else {
            if (!this.audioEl.src.endsWith('test-track.mp3')) this.audioEl.src = 'test-track.mp3';
            if (this.audioEl.duration && tr.offset < this.audioEl.duration) {
                this.audioEl.currentTime = tr.offset;
            }
        }

        if (autoPlay) this.startPlayback();
    }

    /* ========================================================================
       12. PLAYBACK & AUTHENTIC WMP7 HOTKEYS (Z, X, C, V, B, L, P)
       ======================================================================== */
    togglePlay() {
        if (this.isPlaying) this.pausePlayback();
        else this.startPlayback();
    }

    startPlayback() {
        if (!this.audioEl.src) {
            if (window.pirateShell) window.pirateShell.openTrackGate();
            return;
        }
        this.ensureAudioContext();
        this.audioEl.play().then(() => {
            this.isPlaying = true;
            document.getElementById('anubis-pause-base').classList.add('visible');
            document.getElementById('anubis-eye-glow').classList.add('blazing');
            document.getElementById('wmp7-vid-centerbox').classList.add('playing');
        }).catch(() => {});
    }

    pausePlayback() {
        this.audioEl.pause();
        this.isPlaying = false;
        document.getElementById('anubis-pause-base').classList.remove('visible');
        document.getElementById('anubis-eye-glow').classList.remove('blazing');
    }

    stopPlayback() {
        this.audioEl.pause();
        this.audioEl.currentTime = 0;
        this.isPlaying = false;
        document.getElementById('anubis-pause-base').classList.remove('visible');
        document.getElementById('anubis-eye-glow').classList.remove('blazing');
        document.getElementById('wmp7-vid-centerbox').classList.remove('playing');
        this.updateSeekSprite(0);
        document.getElementById('anubis-time-readout').textContent = '00:00';
    }

    initAudioEventsAndHotkeys() {
        const fmt = (sec) => {
            if (!isFinite(sec) || sec < 0) return '00:00';
            return `${String(Math.floor(sec / 60)).padStart(2, '0')}:${String(Math.floor(sec % 60)).padStart(2, '0')}`;
        };

        this.audioEl.addEventListener('timeupdate', () => {
            const cur = this.audioEl.currentTime || 0;
            const dur = this.audioEl.duration || 0;
            const str = fmt(cur);
            document.getElementById('anubis-time-readout').textContent = str;
            if (dur > 0) {
                this.updateSeekSprite(Math.max(0, Math.min(1, cur / dur)));
                document.getElementById('anubis-seek-slider').setAttribute('data-wmp-tip', `Seek - [${str}]`);
            }
        });

        this.audioEl.addEventListener('ended', () => {
            this.selectTrack(this.getNextTrackIndex(), true);
        });

        window.addEventListener('keydown', (e) => {
            if (e.target && ['INPUT', 'TEXTAREA'].includes(e.target.tagName)) return;
            switch (e.key.toLowerCase()) {
                case 'z': this.selectTrack(this.currentTrackIdx - 1, true); break;
                case 'x': this.startPlayback(); break;
                case 'c': this.pausePlayback(); break;
                case 'v': this.stopPlayback(); break;
                case 'b': this.selectTrack(this.getNextTrackIndex(), true); break;
                case 'l': this.fileInput.click(); break;
                case 'p': this.togglePopupView('wmp7-pl-view', 'right-bottom'); break;
            }
        });
    }

    /* ========================================================================
       13. EARLY-2000s WMP7 VISUALIZATIONS (FIRE BARS + PEAK CAPS / AMBIENCE / SCOPE)
       ======================================================================== */
    renderLoop(timestamp) {
        const t = timestamp * 0.001;
        let bass = 0;

        if (this.analyser && this.isPlaying && !this.fileProtocolDirectAudio) {
            this.analyser.getByteFrequencyData(this.freqData);
            this.analyser.getByteTimeDomainData(this.timeData);
            for (let i = 0; i < 14; i++) bass += this.freqData[i];
            bass /= 14;
        } else if (this.isPlaying) {
            // Energetic 124 BPM reactive pulse fallback when running directly via file://
            const beat = Math.pow(Math.max(0, Math.sin(t * Math.PI * 4.13)), 3);
            for (let i = 0; i < 128; i++) {
                const bandDecay = Math.exp(-i * 0.024);
                const shimmer = 0.5 + 0.5 * Math.sin(t * 7.5 + i * 0.43);
                this.freqData[i] = Math.min(255, Math.floor((95 + beat * 145) * bandDecay + shimmer * 55));
                this.timeData[i] = Math.floor(128 + (beat * 54 + 18) * Math.sin(t * 16 + i * 0.25));
            }
            bass = 95 + beat * 135;
        } else {
            for (let i = 0; i < 128; i++) {
                this.freqData[i] = 0;
                this.timeData[i] = 128;
            }
            bass = 0;
        }

        // Reactive 5-frame Anubis Eye Glow
        const eyeEl = document.getElementById('anubis-eye-glow');
        const targetEye = this.isPlaying ? Math.min(4, Math.max(2, Math.round(1.6 + (bass / 195) * 2.6))) : 0;
        if (targetEye !== this.eyeFrame) {
            this.eyeFrame += this.eyeFrame < targetEye ? 1 : -1;
            eyeEl.style.backgroundPosition = `${-this.eyeFrame * 138}px 0`;
        }

        // Render inside Anubis's Crimson Orb (203x142) if Visual Effects toggled
        if (this.orbVisOpen && !this.shutterClosed) {
            this.drawWmp7Vis(this.orbCtx, 203, 142, t, bass);
        }

        // Render inside Video View (320x246) if open & playing
        const vidPopup = document.getElementById('wmp7-video-view');
        if (vidPopup && !vidPopup.hidden && this.isPlaying) {
            this.drawWmp7Vis(this.vidCtx, 320, 246, t, bass);
        }

        requestAnimationFrame((ts) => this.renderLoop(ts));
    }

    drawWmp7Vis(ctx, w, h, t, bass) {
        const mode = this.visModes[this.visModeIdx];

        if (mode === 'firebars') {
            // Classic 2001/2002 Windows Media Player 7 "Bars and Waves: Fire Bars"
            ctx.fillStyle = '#180203';
            ctx.fillRect(0, 0, w, h);

            const numBars = 24;
            const step = Math.floor((w - 16) / numBars);
            const barW = Math.max(3, step - 2);
            const startX = Math.floor((w - numBars * step) / 2);
            const bottomY = h - 18;
            const maxBarH = h - 36;

            for (let i = 0; i < numBars; i++) {
                const val = (this.freqData[i * 3] || 0) / 255;
                const barH = Math.floor(val * maxBarH);
                const x = startX + i * step;

                // Update falling peak-hold cap with 2000s gravity
                if (barH >= this.peakCaps[i]) {
                    this.peakCaps[i] = barH;
                    this.peakVel[i] = 0;
                } else {
                    this.peakVel[i] += 0.18;
                    this.peakCaps[i] = Math.max(0, this.peakCaps[i] - this.peakVel[i]);
                }

                // Segmented 2px Y2K Fire Bricks (Dark Red -> Orange -> Bright Gold)
                for (let py = 0; py < barH; py += 3) {
                    const ratio = py / maxBarH;
                    if (ratio > 0.72) ctx.fillStyle = '#ffff66';
                    else if (ratio > 0.38) ctx.fillStyle = '#ff8800';
                    else ctx.fillStyle = '#cc1100';
                    ctx.fillRect(x, bottomY - py - 2, barW, 2);
                }

                // Classic WMP7 Pale Yellow/White Peak-Hold Cap
                if (this.peakCaps[i] > 1) {
                    ctx.fillStyle = '#ffffcc';
                    ctx.fillRect(x, Math.round(bottomY - this.peakCaps[i] - 3), barW, 2);
                }
            }
        } else if (mode === 'ambience') {
            // Classic WMP7 "Ambience" feedback trail & golden rings
            ctx.fillStyle = 'rgba(20, 2, 3, 0.22)';
            ctx.fillRect(0, 0, w, h);

            const cx = w * 0.5;
            const cy = h * 0.48;
            const r = 18 + (bass / 255) * (Math.min(w, h) * 0.28);

            for (let k = 0; k < 3; k++) {
                ctx.beginPath();
                const vertices = 32;
                for (let i = 0; i <= vertices; i++) {
                    const ang = (i / vertices) * Math.PI * 2 + t * (k % 2 ? -0.8 : 1.1);
                    const bin = (i * 2 + k * 7) % 64;
                    const amp = (this.freqData[bin] / 255) * 20;
                    const rad = r * (0.65 + k * 0.25) + amp;
                    const px = cx + Math.cos(ang) * rad;
                    const py = cy + Math.sin(ang) * rad;
                    if (i === 0) ctx.moveTo(px, py);
                    else ctx.lineTo(px, py);
                }
                ctx.closePath();
                ctx.strokeStyle = k === 0 ? '#ffff88' : (k === 1 ? '#ff9900' : '#cc2200');
                ctx.lineWidth = 1.6;
                ctx.stroke();
            }
        } else {
            // Classic WMP7 "Scope" Phosphor Waveform
            ctx.fillStyle = 'rgba(18, 2, 3, 0.32)';
            ctx.fillRect(0, 0, w, h);

            ctx.beginPath();
            const count = 96;
            const slice = w / (count - 1);
            const midY = h * 0.48;
            for (let i = 0; i < count; i++) {
                const v = ((this.timeData[i] || 128) - 128) / 128;
                const x = i * slice;
                const y = midY + v * (h * 0.36);
                if (i === 0) ctx.moveTo(x, y);
                else ctx.lineTo(x, y);
            }
            ctx.strokeStyle = '#ffe988';
            ctx.lineWidth = 2;
            ctx.stroke();
        }
    }
}

window.addEventListener('DOMContentLoaded', () => {
    window.aomSkin = new AgeOfMythologyWmp7Skin();
});
