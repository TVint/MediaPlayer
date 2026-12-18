/**
 * ============================================================================
 * WINDOWS MEDIA PLAYER 9 SERIES DEFAULT "CORONA" (2003) — js/corona/corona.js
 * Mobile-First Single Centered Reconstruction of Corona.wms & Corona.js
 *
 * - Central 346x344 WMP9 Corona Liquid-Chrome Player
 * - Compact Mini-Toolbar Mode (346x103) via minimize_button.png
 * - Windows Flag Color Chooser (cycles authentic WMP9 skin color hues)
 * - Toggleable WMP9 10-Band Graphic Equalizer (svEqualizer) & Playlist drawers
 * - Synced with Universal Pre-Execution Track Loader ('pirate:trackloaded')
 * ============================================================================
 */

const CORONA_EQ_BANDS = [
    { freq: 31,    left: 78,  label: '31'  },
    { freq: 62,    left: 103, label: '62'  },
    { freq: 125,   left: 128, label: '125' },
    { freq: 250,   left: 153, label: '250' },
    { freq: 500,   left: 178, label: '500' },
    { freq: 1000,  left: 203, label: '1k'  },
    { freq: 2000,  left: 228, label: '2k'  },
    { freq: 4000,  left: 253, label: '4k'  },
    { freq: 8000,  left: 278, label: '8k'  },
    { freq: 16000, left: 303, label: '16k' }
];

const CORONA_EQ_PRESETS = [
    { name: 'Corona TruBass', gains: [ 8,  6,  3,  0, -1,  1,  4,  6,  7,  8] },
    { name: 'Rock',           gains: [ 6,  4,  1, -2, -1,  2,  5,  7,  7,  7] },
    { name: 'Electronic',     gains: [ 9,  7,  2, -2,  0,  2,  5,  7,  8,  9] },
    { name: 'Flat',           gains: [ 0,  0,  0,  0,  0,  0,  0,  0,  0,  0] }
];

class Wmp9CoronaSkinEngine {
    constructor() {
        this.audioEl = document.getElementById('corona-audio');
        this.tooltipEl = document.getElementById('corona-tooltip');
        this.playerUnit = document.getElementById('corona-player-unit');
        this.idleLogo = document.getElementById('corona-idle-logo');
        this.canvas = document.getElementById('corona-vis-canvas');
        this.ctx = this.canvas.getContext('2d');

        // Web Audio API
        this.audioCtx = null;
        this.sourceNode = null;
        this.eqNodes = [];
        this.pannerNode = null;
        this.masterGain = null;
        this.analyser = null;
        this.fileProtocolDirectAudio = false;

        // State
        this.isPlaying = false;
        this.volume = 0.85;
        this.isMuted = false;
        this.balance = 0;
        this.compactMode = false;
        this.eqEnabled = true;

        // WMP9 Color Chooser Hue Presets (Corona Blue, Emerald, Ruby, Amber, Amethyst)
        this.colorHues = [0, 270, 135, 175, 55];
        this.hueIdx = 0;

        this.visModes = ['bars', 'ocean', 'scope'];
        this.visIdx = 0;

        this.currentPresetIdx = 0;
        this.currentGains = [...CORONA_EQ_PRESETS[0].gains];
        this.eqThumbs = [];

        this.tracks = [];
        this.currentTrackIdx = 0;

        this.freqData = new Uint8Array(256);
        this.timeData = new Uint8Array(256);
        this.peakCaps = new Float32Array(32);
        this.peakVel = new Float32Array(32);

        this.init();
    }

    init() {
        this.initTooltips();
        this.initTopRailAndTransports();
        this.initSeekAndVolumeSliders();
        this.initGraphicEqualizer();
        this.initPlaylistDrawer();
        this.initAudioAndTrackGate();

        this.updateVolumeUI(this.volume);
        this.updateSeekUI(0);

        requestAnimationFrame((ts) => this.renderLoop(ts));
    }

    /* ========================================================================
       1. WMP9 TOOLTIPS
       ======================================================================== */
    initTooltips() {
        document.querySelectorAll('[data-c9-tip]').forEach((el) => {
            el.addEventListener('pointerenter', (e) => {
                if (e.pointerType === 'touch') return;
                const t = el.getAttribute('data-c9-tip');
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

            this.eqNodes = CORONA_EQ_BANDS.map((b, idx) => {
                const f = this.audioCtx.createBiquadFilter();
                f.type = idx === 0 ? 'lowshelf' : (idx === CORONA_EQ_BANDS.length - 1 ? 'highshelf' : 'peaking');
                f.frequency.value = b.freq;
                f.Q.value = 1.4;
                f.gain.value = this.eqEnabled ? this.currentGains[idx] : 0;
                return f;
            });

            this.pannerNode = this.audioCtx.createStereoPanner();
            this.pannerNode.pan.value = this.balance;

            this.masterGain = this.audioCtx.createGain();
            this.masterGain.gain.value = this.isMuted ? 0 : this.volume;

            this.analyser = this.audioCtx.createAnalyser();
            this.analyser.fftSize = 512;
            this.analyser.smoothingTimeConstant = 0.8;
            this.freqData = new Uint8Array(this.analyser.frequencyBinCount);
            this.timeData = new Uint8Array(this.analyser.frequencyBinCount);

            let prev = this.sourceNode;
            this.eqNodes.forEach((n) => {
                prev.connect(n);
                prev = n;
            });
            prev.connect(this.pannerNode);
            this.pannerNode.connect(this.masterGain);
            this.masterGain.connect(this.analyser);
            this.analyser.connect(this.audioCtx.destination);
        }

        if (this.audioCtx.state === 'suspended') {
            this.audioCtx.resume();
        }
    }

    /* ========================================================================
       3. TOP CHROME RAIL & ROUND CHROME TRANSPORT CONTROLS
       ======================================================================== */
    initTopRailAndTransports() {
        ['corona-top-ctrl-left', 'corona-top-ctrl-right', 'corona-transports-cluster'].forEach((id) => {
            const box = document.getElementById(id);
            box.querySelectorAll('.c9-hit').forEach((b) => {
                b.addEventListener('pointerdown', () => box.classList.add('pressed'));
                b.addEventListener('pointerup', () => box.classList.remove('pressed'));
                b.addEventListener('pointerleave', () => box.classList.remove('pressed'));
            });
        });

        // Top Left Strip
        document.getElementById('btn-c9-open').addEventListener('click', () => {
            if (window.pirateShell) window.pirateShell.openTrackGate(false);
        });
        document.getElementById('btn-c9-pl').addEventListener('click', () => {
            const pl = document.getElementById('corona-pl-drawer');
            pl.hidden = !pl.hidden;
        });
        const cycleVis = () => {
            if (this.compactMode) {
                this.compactMode = false;
                this.playerUnit.classList.remove('compact-mode');
            }
            this.visIdx = (this.visIdx + 1) % this.visModes.length;
        };
        document.getElementById('btn-c9-vis').addEventListener('click', cycleVis);
        document.getElementById('corona-video-frame').addEventListener('click', cycleVis);

        document.getElementById('btn-c9-eq').addEventListener('click', () => {
            const eq = document.getElementById('corona-eq-drawer');
            eq.hidden = !eq.hidden;
        });

        // Top Right & Restore Compact Toggle
        const toggleCompact = () => {
            this.compactMode = !this.compactMode;
            this.playerUnit.classList.toggle('compact-mode', this.compactMode);
        };
        document.getElementById('btn-c9-min').addEventListener('click', toggleCompact);
        document.getElementById('btn-c9-restore').addEventListener('click', toggleCompact);

        document.getElementById('btn-c9-close').addEventListener('click', () => {
            this.stop();
            document.getElementById('corona-eq-drawer').hidden = true;
            document.getElementById('corona-pl-drawer').hidden = true;
        });

        // Round Chrome Transports
        document.getElementById('btn-c9-play').addEventListener('click', () => this.togglePlay());
        document.getElementById('btn-c9-stop').addEventListener('click', () => this.stop());
        document.getElementById('btn-c9-prev').addEventListener('click', () => {
            if (window.pirateShell) window.pirateShell.prevTrack(true);
            else if (this.tracks.length > 1) this.playTrackAt((this.currentTrackIdx - 1 + this.tracks.length) % this.tracks.length);
            else this.audioEl.currentTime = 0;
        });
        document.getElementById('btn-c9-next').addEventListener('click', () => {
            if (window.pirateShell) window.pirateShell.nextTrack(true);
            else if (this.tracks.length > 1) this.playTrackAt((this.currentTrackIdx + 1) % this.tracks.length);
        });
        document.getElementById('btn-c9-mute').addEventListener('click', () => {
            this.isMuted = !this.isMuted;
            this.applyGain();
            this.updateVolumeUI(this.isMuted ? 0 : this.volume);
        });

        // Seek Capsule RW / FF
        document.getElementById('btn-c9-rw').addEventListener('click', () => {
            this.audioEl.currentTime = Math.max(0, (this.audioEl.currentTime || 0) - 5);
        });
        document.getElementById('btn-c9-ff').addEventListener('click', () => {
            if (this.audioEl.duration) {
                this.audioEl.currentTime = Math.min(this.audioEl.duration, (this.audioEl.currentTime || 0) + 5);
            }
        });

        // Windows Flag Color Chooser Hue Cycle
        document.getElementById('btn-c9-color').addEventListener('click', () => {
            this.hueIdx = (this.hueIdx + 1) % this.colorHues.length;
            const deg = this.colorHues[this.hueIdx];
            document.getElementById('corona-skin-assembly').style.filter =
                `hue-rotate(${deg}deg) drop-shadow(0 20px 42px rgba(0, 0, 0, 0.78))`;
            // Counter-rotate inner canvas so visualizer colors remain natural
            this.canvas.style.filter = `hue-rotate(${-deg}deg)`;
        });
    }

    /* ========================================================================
       4. GREEN GLASS SEEK BAR & DIAGONAL VOLUME WEDGE
       ======================================================================== */
    initSeekAndVolumeSliders() {
        const seekGroove = document.getElementById('corona-seek-groove');
        let dragSeek = false;
        const seekAt = (e) => {
            const r = seekGroove.getBoundingClientRect();
            const norm = Math.max(0, Math.min(1, (e.clientX - r.left) / r.width));
            if (this.audioEl.duration && isFinite(this.audioEl.duration)) {
                this.audioEl.currentTime = norm * this.audioEl.duration;
            }
            this.updateSeekUI(norm);
        };
        seekGroove.addEventListener('pointerdown', (e) => { dragSeek = true; seekGroove.setPointerCapture(e.pointerId); seekAt(e); });
        seekGroove.addEventListener('pointermove', (e) => { if (dragSeek) seekAt(e); });
        seekGroove.addEventListener('pointerup', () => { dragSeek = false; });

        const volWedge = document.getElementById('corona-vol-wedge');
        let dragVol = false;
        const volAt = (e) => {
            const r = volWedge.getBoundingClientRect();
            const norm = Math.max(0, Math.min(1, (e.clientX - r.left) / r.width));
            this.volume = norm;
            this.isMuted = false;
            this.applyGain();
            this.updateVolumeUI(norm);
        };
        volWedge.addEventListener('pointerdown', (e) => { dragVol = true; volWedge.setPointerCapture(e.pointerId); volAt(e); });
        volWedge.addEventListener('pointermove', (e) => { if (dragVol) volAt(e); });
        volWedge.addEventListener('pointerup', () => { dragVol = false; });
    }

    applyGain() {
        const g = this.isMuted ? 0 : this.volume;
        if (this.masterGain && this.audioCtx) {
            this.masterGain.gain.setTargetAtTime(g, this.audioCtx.currentTime, 0.015);
        } else {
            this.audioEl.volume = g;
        }
    }

    updateVolumeUI(norm) {
        const pct = Math.round(norm * 100);
        document.getElementById('corona-vol-fill').style.width = `${pct}%`;
        document.getElementById('corona-vol-thumb').style.left = `${pct}%`;
        document.getElementById('corona-vol-wedge').setAttribute('data-c9-tip', `Volume (${pct}%)`);
    }

    updateSeekUI(norm) {
        const pct = Math.max(0, Math.min(100, norm * 100));
        document.getElementById('corona-seek-fill').style.width = `${pct}%`;
        document.getElementById('corona-seek-thumb').style.left = `${pct}%`;
    }

    /* ========================================================================
       5. WMP9 10-BAND GRAPHIC EQUALIZER DRAWER
       ======================================================================== */
    initGraphicEqualizer() {
        const host = document.getElementById('corona-eq-sliders-host');
        host.innerHTML = '';
        const minY = 8;
        const maxY = 58;
        const gainToY = (g) => minY + ((14 - g) / 28) * (maxY - minY);

        CORONA_EQ_BANDS.forEach((band, idx) => {
            const slot = document.createElement('div');
            slot.className = 'c9-eq-slot';
            slot.style.left = `${band.left}px`;

            const thumb = document.createElement('div');
            thumb.className = 'c9-eq-thumb';
            thumb.style.top = `${gainToY(this.currentGains[idx])}px`;

            const lbl = document.createElement('div');
            lbl.className = 'c9-eq-freq-label';
            lbl.style.left = `${band.left}px`;
            lbl.textContent = band.label;

            slot.appendChild(thumb);
            host.appendChild(slot);
            host.appendChild(lbl);
            this.eqThumbs.push({ slot, thumb, gainToY });

            let drag = false;
            const update = (e) => {
                const r = slot.getBoundingClientRect();
                const relY = Math.max(0, Math.min(1, (e.clientY - r.top) / r.height));
                const g = Math.round(14 - relY * 28);
                this.currentGains[idx] = g;
                thumb.style.top = `${gainToY(g)}px`;
                if (this.eqNodes[idx] && this.audioCtx && this.eqEnabled) {
                    this.eqNodes[idx].gain.setTargetAtTime(g, this.audioCtx.currentTime, 0.02);
                }
                document.getElementById('corona-eq-preset-name').textContent = 'Custom';
            };
            slot.addEventListener('pointerdown', (e) => {
                drag = true;
                slot.classList.add('dragging');
                slot.setPointerCapture(e.pointerId);
                update(e);
            });
            slot.addEventListener('pointermove', (e) => { if (drag) update(e); });
            slot.addEventListener('pointerup', () => {
                drag = false;
                slot.classList.remove('dragging');
            });
        });

        const applyPreset = (pIdx) => {
            this.currentPresetIdx = (pIdx + CORONA_EQ_PRESETS.length) % CORONA_EQ_PRESETS.length;
            const p = CORONA_EQ_PRESETS[this.currentPresetIdx];
            p.gains.forEach((g, idx) => {
                this.currentGains[idx] = g;
                this.eqThumbs[idx].thumb.style.top = `${this.eqThumbs[idx].gainToY(g)}px`;
                if (this.eqNodes[idx] && this.audioCtx) {
                    this.eqNodes[idx].gain.setTargetAtTime(this.eqEnabled ? g : 0, this.audioCtx.currentTime, 0.02);
                }
            });
            document.getElementById('corona-eq-preset-name').textContent = p.name;
        };

        document.getElementById('btn-c9-eq-onoff').addEventListener('click', (e) => {
            this.eqEnabled = !this.eqEnabled;
            e.currentTarget.classList.toggle('active', this.eqEnabled);
            this.eqNodes.forEach((node, idx) => {
                if (this.audioCtx) {
                    node.gain.setTargetAtTime(this.eqEnabled ? this.currentGains[idx] : 0, this.audioCtx.currentTime, 0.02);
                }
            });
        });

        document.getElementById('btn-c9-eq-reset').addEventListener('click', () => applyPreset(CORONA_EQ_PRESETS.length - 1));
        document.getElementById('btn-c9-preset-prev').addEventListener('click', () => applyPreset(this.currentPresetIdx - 1));
        document.getElementById('btn-c9-preset-next').addEventListener('click', () => applyPreset(this.currentPresetIdx + 1));

        // Stereo Balance
        const balTrack = document.getElementById('corona-balance-track');
        let dragBal = false;
        const setBal = (norm) => {
            this.balance = norm * 2 - 1;
            document.getElementById('corona-balance-thumb').style.left = `${norm * 100}%`;
            if (this.pannerNode && this.audioCtx) {
                this.pannerNode.pan.setTargetAtTime(this.balance, this.audioCtx.currentTime, 0.02);
            }
        };
        balTrack.addEventListener('pointerdown', (e) => {
            dragBal = true;
            balTrack.setPointerCapture(e.pointerId);
            const r = balTrack.getBoundingClientRect();
            setBal(Math.max(0, Math.min(1, (e.clientX - r.left) / r.width)));
        });
        balTrack.addEventListener('pointermove', (e) => {
            if (!dragBal) return;
            const r = balTrack.getBoundingClientRect();
            setBal(Math.max(0, Math.min(1, (e.clientX - r.left) / r.width)));
        });
        balTrack.addEventListener('pointerup', () => { dragBal = false; });
        balTrack.addEventListener('dblclick', () => setBal(0.5));
    }

    initPlaylistDrawer() {
        document.getElementById('btn-c9-pl-close').addEventListener('click', () => {
            document.getElementById('corona-pl-drawer').hidden = true;
        });
        document.getElementById('btn-c9-pl-add').addEventListener('click', () => {
            if (window.pirateShell) window.pirateShell.openTrackGate(false);
        });
    }

    /* ========================================================================
       6. AUDIO PLAYBACK & UNIVERSAL TRACK LOADER SYNC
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
            document.getElementById('corona-pause-overlay').hidden = false;
            this.idleLogo.classList.add('hidden');
        }).catch(() => {});
    }

    pause() {
        this.audioEl.pause();
        this.isPlaying = false;
        document.getElementById('corona-pause-overlay').hidden = true;
    }

    stop() {
        this.audioEl.pause();
        this.audioEl.currentTime = 0;
        this.isPlaying = false;
        document.getElementById('corona-pause-overlay').hidden = true;
        this.idleLogo.classList.remove('hidden');
        this.updateSeekUI(0);
        document.getElementById('corona-time-readout').textContent = '00:00';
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
        document.getElementById('corona-track-title').textContent = tr.title;
        this.renderPlaylist();
        this.play();
    }

    renderPlaylist() {
        const host = document.getElementById('corona-playlist-rows');
        host.innerHTML = '';
        this.tracks.forEach((tr, i) => {
            const row = document.createElement('div');
            row.className = `corona-pl-row${i === this.currentTrackIdx ? ' active' : ''}`;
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
            document.getElementById('corona-time-readout').textContent = fmt(cur);
            if (dur > 0) this.updateSeekUI(cur / dur);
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
            document.getElementById('corona-track-title').textContent = 'NESSUNA TRACCIA';
        });
    }

    /* ========================================================================
       7. 60FPS WMP9 CORONA VISUALIZATIONS (BARS & WAVES / OCEAN MIST / SCOPE)
       ======================================================================== */
    renderLoop(timestamp) {
        if (!this.compactMode) {
            const t = timestamp * 0.001;
            const w = 322;
            const h = 232;
            const ctx = this.ctx;
            let bass = 0;

            if (this.isPlaying && this.analyser && !this.fileProtocolDirectAudio) {
                this.analyser.getByteFrequencyData(this.freqData);
                this.analyser.getByteTimeDomainData(this.timeData);
                for (let i = 0; i < 14; i++) bass += this.freqData[i];
                bass /= 14;
            } else if (this.isPlaying) {
                const beat = Math.pow(Math.max(0, Math.sin(t * Math.PI * 4.13)), 3);
                for (let i = 0; i < 128; i++) {
                    this.freqData[i] = Math.min(255, Math.floor((92 + beat * 145) * Math.exp(-i * 0.023) + 45 * Math.sin(t * 7 + i * 0.36)));
                    this.timeData[i] = Math.floor(128 + (beat * 52 + 16) * Math.sin(t * 15 + i * 0.24));
                }
                bass = 95 + beat * 130;
            }

            const mode = this.visModes[this.visIdx];
            if (!this.isPlaying) {
                ctx.fillStyle = '#000000';
                ctx.fillRect(0, 0, w, h);
            } else if (mode === 'bars') {
                // Classic WMP9 "Ocean Mist" Blue-Cyan-White Bars + Falling Peak Caps
                ctx.fillStyle = '#000000';
                ctx.fillRect(0, 0, w, h);
                const bars = 28;
                const step = Math.floor((w - 16) / bars);
                const bw = step - 2;
                const sx = Math.floor((w - bars * step) / 2);
                const by = h - 12;
                const maxH = h - 28;

                for (let i = 0; i < bars; i++) {
                    const val = (this.freqData[i * 3] || 0) / 255;
                    const bh = Math.floor(val * maxH);
                    const x = sx + i * step;

                    if (bh >= this.peakCaps[i]) {
                        this.peakCaps[i] = bh;
                        this.peakVel[i] = 0;
                    } else {
                        this.peakVel[i] += 0.16;
                        this.peakCaps[i] = Math.max(0, this.peakCaps[i] - this.peakVel[i]);
                    }

                    for (let py = 0; py < bh; py += 3) {
                        const r = py / maxH;
                        ctx.fillStyle = r > 0.72 ? '#a5f3fc' : (r > 0.38 ? '#38bdf8' : '#1d4ed8');
                        ctx.fillRect(x, by - py - 2, bw, 2);
                    }
                    if (this.peakCaps[i] > 1) {
                        ctx.fillStyle = '#ffffff';
                        ctx.fillRect(x, Math.round(by - this.peakCaps[i] - 3), bw, 2);
                    }
                }
            } else if (mode === 'ocean') {
                // WMP9 "Alchemy / Battery" Flowing Ribbon Rings
                ctx.fillStyle = 'rgba(0, 4, 14, 0.2)';
                ctx.fillRect(0, 0, w, h);
                const cx = w * 0.5, cy = h * 0.5;
                const baseR = 26 + (bass / 255) * 44;
                for (let k = 0; k < 3; k++) {
                    ctx.beginPath();
                    for (let i = 0; i <= 40; i++) {
                        const a = (i / 40) * Math.PI * 2 + t * (k % 2 ? -0.9 : 1.1);
                        const amp = (this.freqData[(i * 2 + k * 8) % 64] / 255) * 24;
                        const r = baseR * (0.65 + k * 0.25) + amp;
                        const px = cx + Math.cos(a) * r;
                        const py = cy + Math.sin(a) * r;
                        if (i === 0) ctx.moveTo(px, py);
                        else ctx.lineTo(px, py);
                    }
                    ctx.closePath();
                    ctx.strokeStyle = ['#60a5fa', '#34d399', '#c084fc'][k];
                    ctx.lineWidth = 1.8;
                    ctx.stroke();
                }
            } else {
                ctx.fillStyle = 'rgba(0, 0, 0, 0.32)';
                ctx.fillRect(0, 0, w, h);
                ctx.beginPath();
                const slice = w / 127;
                for (let i = 0; i < 128; i++) {
                    const v = ((this.timeData[i] || 128) - 128) / 128;
                    const x = i * slice;
                    const y = h * 0.5 + v * (h * 0.38);
                    if (i === 0) ctx.moveTo(x, y);
                    else ctx.lineTo(x, y);
                }
                ctx.strokeStyle = '#38bdf8';
                ctx.lineWidth = 2;
                ctx.stroke();
            }
        }

        requestAnimationFrame((ts) => this.renderLoop(ts));
    }
}

window.addEventListener('DOMContentLoaded', () => {
    window.coronaSkin = new Wmp9CoronaSkinEngine();
});
