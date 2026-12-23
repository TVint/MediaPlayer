/**
 * ============================================================================
 * OFFICIAL XBOX SKIN FOR WINDOWS MEDIA PLAYER 7.1 (2002) — js/xbox/xbox.js
 * Mobile-First Single Centered Reconstruction of xbox.wms & xbox.js
 *
 * - Single centered Bio-Pod (350x216 main.png)
 * - 30-Frame Curved Volume Sprite (vol.png) & 32-Frame Seek Sprite (seek.png)
 * - Embedded In-Lens 10-Band Equalizer (eq_back.png 169x69 inside Bio-Pod lens)
 * - Green Dome Iris Shutter (intro_anim.png / intro_anim_rev.gif)
 * - Optional frameless WMP7 popups (plBox, videoBox + x_vid_drawer, contentBox)
 * - Synced with Universal Pre-Execution Track Loader ('pirate:trackloaded')
 * ============================================================================
 */

// Exact 10 EQ Band frequencies & native X-coordinates inside 169x69 eq_back.png (xbox.wms L98-107)
const XBOX_EQ_BANDS = [
    { freq: 31,    left: 26,  label: '31hz'  },
    { freq: 63,    left: 39,  label: '63hz'  },
    { freq: 125,   left: 51,  label: '125hz' },
    { freq: 250,   left: 63,  label: '250hz' },
    { freq: 500,   left: 76,  label: '500hz' },
    { freq: 1000,  left: 88,  label: '1khz'  },
    { freq: 2000,  left: 101, label: '2khz'  },
    { freq: 4000,  left: 113, label: '4khz'  },
    { freq: 8000,  left: 125, label: '8khz'  },
    { freq: 16000, left: 138, label: '16khz' }
];

const XBOX_EQ_PRESETS = [
    { name: 'Xbox Plasma', gains: [ 8,  6,  3,  0, -1,  1,  4,  6,  8,  8] },
    { name: 'Rock',        gains: [ 7,  5,  2, -2, -1,  2,  5,  7,  8,  8] },
    { name: 'Techno',      gains: [10,  8,  3, -2,  0,  3,  6,  8,  9, 10] },
    { name: 'Flat',        gains: [ 0,  0,  0,  0,  0,  0,  0,  0,  0,  0] }
];

const XBOX_SHOWCASE_SLIDES = [
    { banner: 'assets/xbox/c_xbox.jpg',        gif: 'assets/xbox/c_xbox_text.gif' },
    { banner: 'assets/xbox/c_games.jpg',       gif: 'assets/xbox/c_games_text.gif' },
    { banner: 'assets/xbox/c_web.jpg',         gif: 'assets/xbox/c_web_text.gif' },
    { banner: 'assets/xbox/c_winmedia.jpg',    gif: 'assets/xbox/c_winmedia_text.gif' },
    { banner: 'assets/xbox/c_winmedia_cs.jpg', gif: 'assets/xbox/c_winmedia_text_cs.gif' }
];

class XboxMp7SkinEngine {
    constructor() {
        this.audioEl = document.getElementById('xbox-audio');
        this.tooltipEl = document.getElementById('xbox-tooltip');
        this.lensCanvas = document.getElementById('xbox-lens-canvas');
        this.lensCtx = this.lensCanvas.getContext('2d');
        this.bigCanvas = document.getElementById('xbox-big-canvas');
        this.bigCtx = this.bigCanvas.getContext('2d');

        // Web Audio API
        this.audioCtx = null;
        this.sourceNode = null;
        this.eqNodes = [];
        this.masterGain = null;
        this.analyser = null;
        this.fileProtocolDirectAudio = false;

        // State
        this.isPlaying = false;
        this.volume = 0.85;
        this.shutterClosed = false;
        this.inLensEqOpen = false;
        this.visModes = ['firebars', 'flubber', 'scope'];
        this.visIdx = 0;

        this.currentPresetIdx = 0;
        this.currentGains = [...XBOX_EQ_PRESETS[0].gains];
        this.eqThumbs = [];
        this.drawerParams = { brightness: 0, contrast: 0, hue: 0, saturation: 0 };

        this.tracks = [];
        this.currentTrackIdx = 0;
        this.slideIdx = 0;
        this.topZ = 55;

        this.freqData = new Uint8Array(256);
        this.timeData = new Uint8Array(256);
        this.peakCaps = new Float32Array(28);
        this.peakVel = new Float32Array(28);

        this.init();
    }

    init() {
        this.initTooltips();
        this.initBioPodControls();
        this.initCurvedArches();
        this.initInLens10BandEq();
        this.initPopupsAndDrawer();
        this.initAudioAndTrackGate();

        this.updateVolumeSprite(this.volume);
        this.updateSeekSprite(0);

        requestAnimationFrame((ts) => this.renderLoop(ts));
    }

    /* ========================================================================
       1. WIN2000 / WMP7 TOOLTIPS
       ======================================================================== */
    initTooltips() {
        document.querySelectorAll('[data-xb-tip]').forEach((el) => {
            el.addEventListener('pointerenter', (e) => {
                if (e.pointerType === 'touch') return;
                const t = el.getAttribute('data-xb-tip');
                if (t) {
                    this.tooltipEl.textContent = t;
                    this.tooltipEl.hidden = false;
                    this.moveTooltip(e.clientX, e.clientY);
                }
            });
            el.addEventListener('pointermove', (e) => {
                if (e.pointerType === 'touch') return;
                this.moveTooltip(e.clientX, e.clientY);
            });
            el.addEventListener('pointerleave', () => {
                this.tooltipEl.hidden = true;
            });
        });
    }

    moveTooltip(x, y, text) {
        if (text) this.tooltipEl.textContent = text;
        if (this.tooltipEl.hidden) return;
        this.tooltipEl.style.left = `${Math.min(window.innerWidth - 150, x + 12)}px`;
        this.tooltipEl.style.top = `${Math.min(window.innerHeight - 28, y + 18)}px`;
    }

    /* ========================================================================
       2. WEB AUDIO API 10-BAND BIQUAD GRAPH
       ======================================================================== */
    ensureAudioContext() {
        if (window.location.protocol === 'file:' && this.audioEl.src && !this.audioEl.src.startsWith('blob:')) {
            this.fileProtocolDirectAudio = true;
            return;
        }
        this.fileProtocolDirectAudio = false;

        if (!this.audioCtx) {
            const AudioCtx = window.AudioContext || window.webkitAudioContext;
            this.audioCtx = new AudioCtx();

            this.sourceNode = this.audioCtx.createMediaElementSource(this.audioEl);

            this.eqNodes = XBOX_EQ_BANDS.map((b, idx) => {
                const f = this.audioCtx.createBiquadFilter();
                f.type = idx === 0 ? 'lowshelf' : (idx === XBOX_EQ_BANDS.length - 1 ? 'highshelf' : 'peaking');
                f.frequency.value = b.freq;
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
       3. BIO-POD BUTTONS, GREEN DOME SHUTTER & TRANSPORT BAR
       ======================================================================== */
    initBioPodControls() {
        const tbar = document.getElementById('xbox-transport-bar');
        tbar.querySelectorAll('.xbox-tbar-hit').forEach((btn) => {
            btn.addEventListener('pointerdown', () => tbar.classList.add('pressed'));
            btn.addEventListener('pointerup', () => tbar.classList.remove('pressed'));
            btn.addEventListener('pointerleave', () => tbar.classList.remove('pressed'));
        });

        document.getElementById('btn-xbox-play').addEventListener('click', () => this.togglePlay());
        document.getElementById('btn-xbox-stop').addEventListener('click', () => this.stop());
        document.getElementById('btn-xbox-open').addEventListener('click', () => {
            if (window.pirateShell) window.pirateShell.openTrackGate(false);
        });
        document.getElementById('btn-xbox-prev').addEventListener('click', () => {
            if (window.pirateShell) window.pirateShell.prevTrack(true);
            else if (this.tracks.length > 1) this.playTrackAt((this.currentTrackIdx - 1 + this.tracks.length) % this.tracks.length);
            else this.audioEl.currentTime = 0;
        });
        document.getElementById('btn-xbox-next').addEventListener('click', () => {
            if (window.pirateShell) window.pirateShell.nextTrack(true);
            else if (this.tracks.length > 1) this.playTrackAt((this.currentTrackIdx + 1) % this.tracks.length);
        });

        // Green Dome Iris Shutter
        const shutterEl = document.getElementById('xbox-dome-shutter');
        const revBtn = document.getElementById('btn-xbox-shutter');
        const toggleShutter = () => {
            this.shutterClosed = !this.shutterClosed;
            revBtn.classList.toggle('closed', this.shutterClosed);
            revBtn.setAttribute('data-xb-tip', this.shutterClosed ? 'Open Shutter' : 'Close Shutter');
            shutterEl.style.backgroundImage = this.shutterClosed
                ? "url('assets/xbox/intro_anim_rev.gif')"
                : "url('assets/xbox/intro_anim.gif')";
            shutterEl.classList.toggle('closed', this.shutterClosed);
        };
        revBtn.addEventListener('click', toggleShutter);
        document.getElementById('btn-xbox-min').addEventListener('click', toggleShutter);

        // Top Full & Close buttons
        document.getElementById('btn-xbox-full').addEventListener('click', () => this.togglePopup('xbox-video-popup'));
        document.getElementById('btn-xbox-close').addEventListener('click', () => {
            this.stop();
            document.querySelectorAll('.xbox-popup').forEach((p) => { p.hidden = true; });
        });

        // Xbox Jewel -> 2002 Content Showcase Popup
        document.getElementById('btn-xbox-jewel').addEventListener('click', () => this.togglePopup('xbox-content-popup'));

        // Cradle Micro-Buttons (Embedded In-Lens EQ, Vis Cycle, Playlist Popup)
        const eqBtn = document.getElementById('btn-xbox-eq');
        const inLensEq = document.getElementById('xbox-inlens-eq');
        eqBtn.addEventListener('click', () => {
            this.inLensEqOpen = !this.inLensEqOpen;
            inLensEq.hidden = !this.inLensEqOpen;
            eqBtn.classList.toggle('active', this.inLensEqOpen);
        });

        document.getElementById('btn-xbox-vis').addEventListener('click', () => {
            if (this.inLensEqOpen) {
                this.inLensEqOpen = false;
                inLensEq.hidden = true;
                eqBtn.classList.remove('active');
            } else {
                this.visIdx = (this.visIdx + 1) % this.visModes.length;
            }
        });

        document.getElementById('btn-xbox-vis-prev').addEventListener('click', () => {
            this.inLensEqOpen = false;
            inLensEq.hidden = true;
            eqBtn.classList.remove('active');
            this.visIdx = (this.visIdx - 1 + this.visModes.length) % this.visModes.length;
        });

        const visNextBtn = document.getElementById('btn-xbox-vis-next');
        if (visNextBtn) {
            visNextBtn.addEventListener('click', () => {
                this.inLensEqOpen = false;
                inLensEq.hidden = true;
                eqBtn.classList.remove('active');
                this.visIdx = (this.visIdx + 1) % this.visModes.length;
            });
        }

        document.getElementById('btn-xbox-pl').addEventListener('click', () => this.togglePopup('xbox-pl-popup'));
    }

    /* ========================================================================
       4. 30-FRAME CURVED VOLUME ARCH & 32-FRAME CURVED SEEK ARCH
       ======================================================================== */
    initCurvedArches() {
        const volEl = document.getElementById('xbox-vol-arch');
        let dragVol = false;
        const applyVol = (e) => {
            const rect = volEl.getBoundingClientRect();
            const norm = Math.max(0, Math.min(1, (e.clientX - rect.left) / rect.width));
            this.volume = norm;
            if (this.masterGain && this.audioCtx) {
                this.masterGain.gain.setTargetAtTime(norm, this.audioCtx.currentTime, 0.015);
            } else {
                this.audioEl.volume = norm;
            }
            this.updateVolumeSprite(norm);
        };

        volEl.addEventListener('pointerdown', (e) => {
            dragVol = true;
            volEl.setPointerCapture(e.pointerId);
            applyVol(e);
        });
        volEl.addEventListener('pointermove', (e) => { if (dragVol) applyVol(e); });
        volEl.addEventListener('pointerup', () => { dragVol = false; });

        const seekEl = document.getElementById('xbox-seek-arch');
        let dragSeek = false;
        const applySeek = (e) => {
            const rect = seekEl.getBoundingClientRect();
            const norm = Math.max(0, Math.min(1, (e.clientX - rect.left) / rect.width));
            if (this.audioEl.duration && isFinite(this.audioEl.duration)) {
                this.audioEl.currentTime = norm * this.audioEl.duration;
            }
            this.updateSeekSprite(norm);
        };

        seekEl.addEventListener('pointerdown', (e) => {
            dragSeek = true;
            seekEl.setPointerCapture(e.pointerId);
            applySeek(e);
        });
        seekEl.addEventListener('pointermove', (e) => { if (dragSeek) applySeek(e); });
        seekEl.addEventListener('pointerup', () => { dragSeek = false; });
    }

    updateVolumeSprite(norm) {
        const frame = Math.min(29, Math.max(0, Math.round(norm * 29)));
        const volEl = document.getElementById('xbox-vol-arch');
        volEl.style.backgroundPosition = `${-frame * 168}px 0`;
        volEl.setAttribute('data-xb-tip', `Volume (${Math.round(norm * 100)}%)`);
    }

    updateSeekSprite(norm) {
        const frame = Math.min(31, Math.max(0, Math.round(norm * 31)));
        document.getElementById('xbox-seek-arch').style.backgroundPosition = `${-frame * 131}px 0`;
    }

    /* ========================================================================
       5. EMBEDDED IN-LENS 10-BAND EQUALIZER (169x69 eq_back.png)
       ======================================================================== */
    initInLens10BandEq() {
        const host = document.getElementById('xbox-eq-sliders-host');
        host.innerHTML = '';
        const minY = 3;
        const maxY = 39;
        const gainToY = (g) => minY + ((14 - g) / 28) * (maxY - minY);

        XBOX_EQ_BANDS.forEach((band, idx) => {
            const slot = document.createElement('div');
            slot.className = 'xbox-eq-band-slot';
            slot.style.left = `${band.left}px`;
            slot.title = band.label;

            const thumb = document.createElement('div');
            thumb.className = 'xbox-eq-thumb';
            thumb.style.top = `${gainToY(this.currentGains[idx])}px`;

            slot.appendChild(thumb);
            host.appendChild(slot);
            this.eqThumbs.push({ slot, thumb, gainToY });

            let dragging = false;
            const update = (e) => {
                const rect = slot.getBoundingClientRect();
                const relY = Math.max(0, Math.min(1, (e.clientY - rect.top) / rect.height));
                const g = Math.round(14 - relY * 28);
                this.currentGains[idx] = g;
                thumb.style.top = `${gainToY(g)}px`;
                if (this.eqNodes[idx] && this.audioCtx) {
                    this.eqNodes[idx].gain.setTargetAtTime(g, this.audioCtx.currentTime, 0.02);
                }
                document.getElementById('xbox-eq-preset-text').textContent = 'Custom';
            };

            slot.addEventListener('pointerdown', (e) => {
                dragging = true;
                slot.classList.add('dragging');
                slot.setPointerCapture(e.pointerId);
                update(e);
            });
            slot.addEventListener('pointermove', (e) => { if (dragging) update(e); });
            slot.addEventListener('pointerup', () => {
                dragging = false;
                slot.classList.remove('dragging');
            });
        });

        const applyPreset = (pIdx) => {
            this.currentPresetIdx = (pIdx + XBOX_EQ_PRESETS.length) % XBOX_EQ_PRESETS.length;
            const p = XBOX_EQ_PRESETS[this.currentPresetIdx];
            p.gains.forEach((g, idx) => {
                this.currentGains[idx] = g;
                this.eqThumbs[idx].thumb.style.top = `${this.eqThumbs[idx].gainToY(g)}px`;
                if (this.eqNodes[idx] && this.audioCtx) {
                    this.eqNodes[idx].gain.setTargetAtTime(g, this.audioCtx.currentTime, 0.02);
                }
            });
            document.getElementById('xbox-eq-preset-text').textContent = p.name;
        };

        document.getElementById('btn-xbox-eq-prev').addEventListener('click', () => applyPreset(this.currentPresetIdx - 1));
        document.getElementById('btn-xbox-eq-next').addEventListener('click', () => applyPreset(this.currentPresetIdx + 1));
    }

    /* ========================================================================
       6. SATELLITE POPUPS, VIDEO DRAWER & 2002 SHOWCASE
       ======================================================================== */
    initPopupsAndDrawer() {
        document.querySelectorAll('[data-xb-close]').forEach((btn) => {
            btn.addEventListener('click', () => {
                const p = document.getElementById(btn.dataset.xbClose);
                if (p) p.hidden = true;
            });
        });

        document.querySelectorAll('[data-xb-drag]').forEach((bar) => {
            let drag = false, sx = 0, sy = 0, ox = 0, oy = 0;
            bar.addEventListener('pointerdown', (e) => {
                if (e.target.closest('button')) return;
                const win = document.getElementById(bar.dataset.xbDrag);
                drag = true;
                const r = win.getBoundingClientRect();
                sx = e.clientX; sy = e.clientY; ox = r.left; oy = r.top;
                this.topZ++;
                win.style.zIndex = String(this.topZ);
                bar.setPointerCapture(e.pointerId);
            });
            bar.addEventListener('pointermove', (e) => {
                if (!drag) return;
                const win = document.getElementById(bar.dataset.xbDrag);
                win.style.left = `${Math.max(6, Math.min(window.innerWidth - 140, ox + (e.clientX - sx)))}px`;
                win.style.top = `${Math.max(50, Math.min(window.innerHeight - 80, oy + (e.clientY - sy)))}px`;
            });
            bar.addEventListener('pointerup', () => { drag = false; });
        });

        // Video Drawer Sliders
        document.querySelectorAll('.xd-slider-track').forEach((tr) => {
            const param = tr.dataset.param;
            let drag = false;
            const update = (e) => {
                const r = tr.getBoundingClientRect();
                const norm = Math.max(0, Math.min(1, (e.clientX - r.left) / r.width));
                this.drawerParams[param] = norm * 2 - 1;
                document.getElementById(`xthumb-${param}`).style.left = `${norm * 100}%`;
                this.applyFilters();
            };
            tr.addEventListener('pointerdown', (e) => { drag = true; tr.setPointerCapture(e.pointerId); update(e); });
            tr.addEventListener('pointermove', (e) => { if (drag) update(e); });
            tr.addEventListener('pointerup', () => { drag = false; });
        });

        document.querySelectorAll('.xd-reset-hit').forEach((btn) => {
            btn.addEventListener('click', () => {
                const p = btn.dataset.reset;
                this.drawerParams[p] = 0;
                document.getElementById(`xthumb-${p}`).style.left = '50%';
                this.applyFilters();
            });
        });

        // Content Showcase Slides
        const showSlide = (i) => {
            this.slideIdx = (i + XBOX_SHOWCASE_SLIDES.length) % XBOX_SHOWCASE_SLIDES.length;
            const s = XBOX_SHOWCASE_SLIDES[this.slideIdx];
            document.getElementById('xbox-content-banner').style.backgroundImage = `url('${s.banner}')`;
            document.getElementById('xbox-content-gif').style.backgroundImage = `url('${s.gif}')`;
        };
        document.getElementById('btn-xbox-c-prev').addEventListener('click', () => showSlide(this.slideIdx - 1));
        document.getElementById('btn-xbox-c-next').addEventListener('click', () => showSlide(this.slideIdx + 1));

        document.getElementById('btn-xbox-pl-load').addEventListener('click', () => {
            if (window.pirateShell) window.pirateShell.openTrackGate(false);
        });
    }

    applyFilters() {
        const b = 100 + Math.round(this.drawerParams.brightness * 45);
        const c = 100 + Math.round(this.drawerParams.contrast * 45);
        const h = Math.round(this.drawerParams.hue * 180);
        const s = 100 + Math.round(this.drawerParams.saturation * 80);
        const css = `brightness(${b}%) contrast(${c}%) hue-rotate(${h}deg) saturate(${s}%)`;
        this.lensCanvas.style.filter = css;
        this.bigCanvas.style.filter = css;
    }

    togglePopup(id) {
        const win = document.getElementById(id);
        if (!win) return;
        if (!win.hidden) {
            win.hidden = true;
            return;
        }
        win.hidden = false;
        this.topZ++;
        win.style.zIndex = String(this.topZ);
        if (!win.dataset.placed) {
            win.style.left = `${Math.max(8, Math.round((window.innerWidth - win.offsetWidth) / 2))}px`;
            win.style.top = `${Math.max(56, Math.round(window.innerHeight * 0.54))}px`;
            win.dataset.placed = '1';
        }
    }

    /* ========================================================================
       7. AUDIO PLAYBACK & UNIVERSAL TRACK LOADER SYNC
       ======================================================================== */
    togglePlay() {
        if (this.isPlaying) this.pause();
        else this.play();
    }

    play() {
        if (!this.audioEl.src) {
            if (window.pirateShell) window.pirateShell.openTrackGate(false);
            return;
        }
        this.ensureAudioContext();
        this.audioEl.play().then(() => {
            this.isPlaying = true;
            document.getElementById('xbox-pause-overlay').classList.add('visible');
            document.getElementById('btn-xbox-jewel').classList.add('playing');
        }).catch(() => {});
    }

    pause() {
        this.audioEl.pause();
        this.isPlaying = false;
        document.getElementById('xbox-pause-overlay').classList.remove('visible');
        document.getElementById('btn-xbox-jewel').classList.remove('playing');
    }

    stop() {
        this.audioEl.pause();
        this.audioEl.currentTime = 0;
        this.isPlaying = false;
        document.getElementById('xbox-pause-overlay').classList.remove('visible');
        document.getElementById('btn-xbox-jewel').classList.remove('playing');
        this.updateSeekSprite(0);
        document.getElementById('xbox-time-readout').textContent = '00:00';
    }

    playTrackAt(idx) {
        if (window.pirateShell && window.pirateShell.tracks[idx]) {
            window.pirateShell.selectTrack(idx, true);
            return;
        }
        if (!this.tracks[idx]) return;
        this.currentTrackIdx = idx;
        const tr = this.tracks[idx];
        this.audioEl.src = tr.url;
        document.getElementById('pod-marquee-text').textContent = tr.title;
        document.getElementById('xbox-now-title').textContent = tr.title;
        this.renderPlaylist();
        this.play();
    }

    renderPlaylist() {
        const host = document.getElementById('xbox-playlist-rows');
        host.innerHTML = '';
        this.tracks.forEach((tr, i) => {
            const row = document.createElement('div');
            row.className = `xbox-pl-row${i === this.currentTrackIdx ? ' active' : ''}`;
            row.innerHTML = `<span>${String(i + 1).padStart(2, '0')}. ${tr.title}</span><span>${tr.sizeLabel || ''}</span>`;
            row.addEventListener('click', () => this.playTrackAt(i));
            host.appendChild(row);
        });
    }

    initAudioAndTrackGate() {
        const fmt = (s) => (!isFinite(s) || s < 0)
            ? '00:00'
            : `${String(Math.floor(s / 60)).padStart(2, '0')}:${String(Math.floor(s % 60)).padStart(2, '0')}`;

        this.audioEl.addEventListener('timeupdate', () => {
            const cur = this.audioEl.currentTime || 0;
            const dur = this.audioEl.duration || 0;
            document.getElementById('xbox-time-readout').textContent = fmt(cur);
            if (dur > 0) this.updateSeekSprite(cur / dur);
        });

        this.audioEl.addEventListener('ended', () => {
            if (window.pirateShell && window.pirateShell.handleTrackEnded()) return;
            this.stop();
        });

        window.addEventListener('pirate:playlistupdated', (e) => {
            const d = e.detail || {};
            this.tracks = (d.tracks || []).map((t) => ({
                title: t.title,
                url: t.url,
                sizeLabel: t.durationLabel !== '--:--' ? t.durationLabel : (t.sizeLabel || '')
            }));
            this.currentTrackIdx = typeof d.currentIndex === 'number' ? d.currentIndex : 0;
            this.renderPlaylist();
        });

        window.addEventListener('pirate:trackloaded', (e) => {
            const d = e.detail || {};
            if (!d.url) return;
            this.stop();
            if (d.autoPlay) {
                this.play();
            }
        });

        window.addEventListener('pirate:trackcleared', () => {
            this.stop();
            document.getElementById('pod-marquee-text').textContent = 'Nessuna traccia';
            document.getElementById('xbox-now-title').textContent = 'NESSUNA TRACCIA';
        });
    }

    /* ========================================================================
       8. 60FPS IN-LENS WMP7 VISUALIZER (XBOX FIRE BARS / FLUBBER / SCOPE)
       ======================================================================== */
    renderLoop(timestamp) {
        const t = timestamp * 0.001;
        let bass = 0;

        if (this.isPlaying && this.analyser && !this.fileProtocolDirectAudio) {
            this.analyser.getByteFrequencyData(this.freqData);
            this.analyser.getByteTimeDomainData(this.timeData);
            for (let i = 0; i < 12; i++) bass += this.freqData[i];
            bass /= 12;
        } else if (this.isPlaying) {
            const beat = Math.pow(Math.max(0, Math.sin(t * Math.PI * 4.1)), 3);
            for (let i = 0; i < 128; i++) {
                this.freqData[i] = Math.min(255, Math.floor((90 + beat * 145) * Math.exp(-i * 0.025) + 42 * Math.sin(t * 7 + i * 0.35)));
                this.timeData[i] = Math.floor(128 + (beat * 50 + 16) * Math.sin(t * 14 + i * 0.25));
            }
            bass = 92 + beat * 130;
        } else {
            this.freqData.fill(0);
            this.timeData.fill(128);
        }

        if (!this.inLensEqOpen && !this.shutterClosed) {
            this.drawXboxVis(this.lensCtx, 169, 69, t, bass);
        }

        const vidPop = document.getElementById('xbox-video-popup');
        if (vidPop && !vidPop.hidden) {
            this.drawXboxVis(this.bigCtx, 280, 168, t, bass);
        }

        requestAnimationFrame((ts) => this.renderLoop(ts));
    }

    drawXboxVis(ctx, w, h, t, bass) {
        const mode = this.visModes[this.visIdx];
        if (!this.isPlaying) {
            ctx.clearRect(0, 0, w, h);
            return;
        }

        if (mode === 'firebars') {
            ctx.fillStyle = 'rgba(3, 10, 2, 0.72)';
            ctx.fillRect(0, 0, w, h);
            const bars = 20;
            const step = Math.floor((w - 10) / bars);
            const bw = Math.max(2, step - 2);
            const sx = Math.floor((w - bars * step) / 2);
            const by = h - 6;
            const maxH = h - 16;

            for (let i = 0; i < bars; i++) {
                const val = (this.freqData[i * 3] || 0) / 255;
                const bh = Math.floor(val * maxH);
                const x = sx + i * step;

                if (bh >= this.peakCaps[i]) {
                    this.peakCaps[i] = bh;
                    this.peakVel[i] = 0;
                } else {
                    this.peakVel[i] += 0.14;
                    this.peakCaps[i] = Math.max(0, this.peakCaps[i] - this.peakVel[i]);
                }

                for (let py = 0; py < bh; py += 3) {
                    const r = py / maxH;
                    ctx.fillStyle = r > 0.72 ? '#eaff99' : (r > 0.35 ? '#7ec509' : '#2a7505');
                    ctx.fillRect(x, by - py - 2, bw, 2);
                }
                if (this.peakCaps[i] > 1) {
                    ctx.fillStyle = '#ffffff';
                    ctx.fillRect(x, Math.round(by - this.peakCaps[i] - 3), bw, 2);
                }
            }
        } else if (mode === 'flubber') {
            ctx.fillStyle = 'rgba(3, 9, 2, 0.3)';
            ctx.fillRect(0, 0, w, h);
            const cx = w * 0.5;
            const cy = h * 0.5;
            const baseR = Math.min(w, h) * 0.24 + (bass / 255) * 14;
            ctx.beginPath();
            for (let i = 0; i <= 48; i++) {
                const a = (i / 48) * Math.PI * 2;
                const r = baseR + (this.freqData[i % 32] / 255) * 12 + Math.sin(a * 3 + t * 3.5) * 4;
                const px = cx + Math.cos(a) * r;
                const py = cy + Math.sin(a) * r;
                if (i === 0) ctx.moveTo(px, py);
                else ctx.lineTo(px, py);
            }
            ctx.closePath();
            ctx.fillStyle = 'rgba(126, 197, 9, 0.32)';
            ctx.fill();
            ctx.strokeStyle = '#9ef161';
            ctx.lineWidth = 1.8;
            ctx.stroke();
        } else {
            ctx.fillStyle = 'rgba(3, 9, 2, 0.35)';
            ctx.fillRect(0, 0, w, h);
            ctx.beginPath();
            const slice = w / 95;
            for (let i = 0; i < 96; i++) {
                const v = ((this.timeData[i] || 128) - 128) / 128;
                const x = i * slice;
                const y = h * 0.5 + v * (h * 0.38);
                if (i === 0) ctx.moveTo(x, y);
                else ctx.lineTo(x, y);
            }
            ctx.strokeStyle = '#9ef161';
            ctx.lineWidth = 1.8;
            ctx.stroke();
        }
    }
}

window.addEventListener('DOMContentLoaded', () => {
    window.xboxSkin = new XboxMp7SkinEngine();
});
