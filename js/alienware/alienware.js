/**
 * ============================================================================
 * ALIENWARE INVADER FOR WINDOWS MEDIA PLAYER (2005) — js/alienware/alienware.js
 * Mobile-First Single Centered Reconstruction of awi.wms & awi.js
 *
 * - Single centered Alienware Invader Pod (main_back.png 406x380 <-> preview.png)
 * - Dual synchronized 16-frame curved Volume drums (volume.png & volume2.png)
 * - Authentic frameless WMP satellite windows (metaView, eqView, visView, plView)
 *   hidden on startup and toggled strictly from the pod's cockpit buttons
 * - Synced with Universal Pre-Execution Track Loader ('pirate:trackloaded')
 * ============================================================================
 */

// Exact 10 EQ Band frequencies & native X-coordinates inside 359x213 eq_back.png (awi.wms L220-229)
const AW_EQ_BANDS = [
    { freq: 31,    left: 30,  label: '31Hz'  },
    { freq: 63,    left: 46,  label: '63Hz'  },
    { freq: 125,   left: 62,  label: '125Hz' },
    { freq: 250,   left: 78,  label: '250Hz' },
    { freq: 500,   left: 94,  label: '500Hz' },
    { freq: 1000,  left: 110, label: '1kHz'  },
    { freq: 2000,  left: 126, label: '2kHz'  },
    { freq: 4000,  left: 142, label: '4kHz'  },
    { freq: 8000,  left: 158, label: '8kHz'  },
    { freq: 16000, left: 174, label: '16kHz' }
];

const AW_EQ_PRESETS = [
    { name: 'Alien Overdrive', gains: [ 8,  6,  3,  0, -1,  1,  4,  6,  8,  9] },
    { name: 'Area-51 Sub',     gains: [11,  9,  5,  1, -2, -1,  2,  5,  7,  7] },
    { name: 'Cyber Rock',      gains: [ 7,  5,  1, -2,  0,  3,  6,  7,  8,  8] },
    { name: 'Flat 0 dB',       gains: [ 0,  0,  0,  0,  0,  0,  0,  0,  0,  0] }
];

class AlienwareInvaderWmpSkin {
    constructor() {
        this.audioEl = document.getElementById('alienware-audio');
        this.tooltipEl = document.getElementById('aw-tooltip');
        this.visCanvas = document.getElementById('aw-vis-canvas');
        this.visCtx = this.visCanvas.getContext('2d');

        // Web Audio API
        this.audioCtx = null;
        this.sourceNode = null;
        this.eqNodes = [];
        this.trubassNode = null;
        this.pannerNode = null;
        this.masterGain = null;
        this.analyser = null;
        this.fileProtocolDirectAudio = false;

        // State
        this.isPlaying = false;
        this.volume = 0.85;
        this.isMuted = false;
        this.balance = 0;
        this.srsActive = true;
        this.shutterClosed = false;
        this.hueIdx = 0;
        this.hueAngles = [0, 275, 85, 165]; // Cyan, Matrix Green, Plasma Purple, Red

        this.currentPresetIdx = 0;
        this.currentGains = [...AW_EQ_PRESETS[0].gains];
        this.eqThumbs = [];

        this.tracks = [];
        this.currentTrackIdx = 0;
        this.visModeIdx = 0;
        this.topZ = 55;

        this.freqData = new Uint8Array(256);
        this.timeData = new Uint8Array(256);
        this.peakCaps = new Float32Array(28);
        this.peakVel = new Float32Array(28);

        this.init();
    }

    init() {
        this.initTooltips();
        this.initCockpitControls();
        this.initDualVolumeDrums();
        this.initMetaSeekBar();
        this.init10BandHardwareEq();
        this.initPopups();
        this.initAudioAndTrackGate();

        this.updateVolumeDrums(this.volume);

        requestAnimationFrame((ts) => this.renderLoop(ts));
    }

    /* ========================================================================
       1. WIN2000 / WMP TOOLTIPS
       ======================================================================== */
    initTooltips() {
        document.querySelectorAll('[data-aw-tip]').forEach((el) => {
            el.addEventListener('pointerenter', (e) => {
                if (e.pointerType === 'touch') return;
                const t = el.getAttribute('data-aw-tip');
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
       2. WEB AUDIO API 10-BAND EQ + SRS TRUBASS + STEREO PANNER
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

            this.eqNodes = AW_EQ_BANDS.map((b, idx) => {
                const f = this.audioCtx.createBiquadFilter();
                f.type = idx === 0 ? 'lowshelf' : (idx === AW_EQ_BANDS.length - 1 ? 'highshelf' : 'peaking');
                f.frequency.value = b.freq;
                f.Q.value = 1.4;
                f.gain.value = this.currentGains[idx];
                return f;
            });

            this.trubassNode = this.audioCtx.createBiquadFilter();
            this.trubassNode.type = 'lowshelf';
            this.trubassNode.frequency.value = 82;
            this.trubassNode.gain.value = this.srsActive ? 6.0 : 0;

            this.pannerNode = this.audioCtx.createStereoPanner();
            this.pannerNode.pan.value = this.balance;

            this.masterGain = this.audioCtx.createGain();
            this.masterGain.gain.value = this.isMuted ? 0 : this.volume;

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
            prev.connect(this.trubassNode);
            this.trubassNode.connect(this.pannerNode);
            this.pannerNode.connect(this.masterGain);
            this.masterGain.connect(this.analyser);
            this.analyser.connect(this.audioCtx.destination);
        }

        if (this.audioCtx.state === 'suspended') {
            this.audioCtx.resume();
        }
    }

    playClickSfx() {
        try {
            const a = new Audio('assets/alienware/click.wav');
            a.volume = 0.35;
            a.play().catch(() => {});
        } catch (_) {}
    }

    /* ========================================================================
       3. COCKPIT BUTTON CLUSTERS & SHUTTER MORPH
       ======================================================================== */
    initCockpitControls() {
        ['aw-top-cluster', 'aw-bot-cluster'].forEach((cid) => {
            const cl = document.getElementById(cid);
            cl.querySelectorAll('.aw-hit').forEach((b) => {
                b.addEventListener('pointerdown', () => cl.classList.add('pressed'));
                b.addEventListener('pointerup', () => cl.classList.remove('pressed'));
                b.addEventListener('pointerleave', () => cl.classList.remove('pressed'));
            });
        });

        // Top Cluster
        document.getElementById('btn-aw-meta').addEventListener('click', () => {
            this.playClickSfx();
            this.togglePopup('aw-meta-view', 'top');
        });
        document.getElementById('aw-visor-time').addEventListener('click', () => {
            this.playClickSfx();
            this.togglePopup('aw-meta-view', 'top');
        });
        document.getElementById('btn-aw-pl').addEventListener('click', () => {
            this.playClickSfx();
            this.togglePopup('aw-pl-view', 'bottom');
        });
        document.getElementById('btn-aw-eq').addEventListener('click', () => {
            this.playClickSfx();
            this.togglePopup('aw-eq-view', 'bottom');
        });
        document.getElementById('btn-aw-vis').addEventListener('click', () => {
            this.playClickSfx();
            this.togglePopup('aw-vis-view', 'bottom');
        });
        document.getElementById('btn-aw-rib-vis').addEventListener('click', () => {
            this.playClickSfx();
            this.togglePopup('aw-vis-view', 'bottom');
        });
        document.getElementById('btn-aw-open').addEventListener('click', () => {
            this.playClickSfx();
            if (window.pirateShell) window.pirateShell.openTrackGate(false);
        });

        // Bottom Transport Cluster
        document.getElementById('btn-aw-play').addEventListener('click', () => this.play());
        document.getElementById('btn-aw-pause').addEventListener('click', () => this.pause());
        document.getElementById('btn-aw-stop').addEventListener('click', () => this.stop());
        document.getElementById('btn-aw-prev').addEventListener('click', () => {
            this.playClickSfx();
            if (window.pirateShell) window.pirateShell.prevTrack(true);
            else if (this.tracks.length > 1) this.playTrackAt((this.currentTrackIdx - 1 + this.tracks.length) % this.tracks.length);
            else this.audioEl.currentTime = 0;
        });
        document.getElementById('btn-aw-next').addEventListener('click', () => {
            this.playClickSfx();
            if (window.pirateShell) window.pirateShell.nextTrack(true);
            else if (this.tracks.length > 1) this.playTrackAt((this.currentTrackIdx + 1) % this.tracks.length);
        });
        document.getElementById('btn-aw-mute').addEventListener('click', () => {
            this.playClickSfx();
            this.isMuted = !this.isMuted;
            this.applyMasterGain();
        });

        // Morphing Helmet Shutter (preview.png <-> main_back.png)
        const toggleShutter = () => {
            this.playClickSfx();
            this.shutterClosed = !this.shutterClosed;
            document.getElementById('aw-main-view').hidden = this.shutterClosed;
            document.getElementById('aw-preview-closed').hidden = !this.shutterClosed;
        };
        document.getElementById('btn-aw-shutter').addEventListener('click', toggleShutter);
        document.getElementById('btn-aw-rib-min').addEventListener('click', toggleShutter);
        document.getElementById('aw-preview-closed').addEventListener('click', toggleShutter);

        document.getElementById('btn-aw-rib-close').addEventListener('click', () => {
            this.stop();
            document.querySelectorAll('.aw-popup').forEach((p) => { p.hidden = true; });
        });

        // Alien Head Emblem -> AlienFX LED Hue Cycle
        document.getElementById('btn-aw-alienfx').addEventListener('click', () => {
            this.playClickSfx();
            this.hueIdx = (this.hueIdx + 1) % this.hueAngles.length;
            const deg = this.hueAngles[this.hueIdx];
            document.getElementById('aw-skin-wrap').style.filter =
                `hue-rotate(${deg}deg) drop-shadow(0 22px 40px rgba(0, 0, 0, 0.95))`;
        });
    }

    /* ========================================================================
       4. DUAL SYNCHRONIZED 16-STEP CURVED VOLUME DRUMS
       ======================================================================== */
    initDualVolumeDrums() {
        const d1 = document.getElementById('aw-vol-drum1');
        const d2 = document.getElementById('aw-vol-drum2');

        [d1, d2].forEach((drum) => {
            let dragging = false;
            const apply = (e) => {
                const rect = drum.getBoundingClientRect();
                // Top = 100%, Bottom = 0%
                const norm = Math.max(0, Math.min(1, 1 - (e.clientY - rect.top) / rect.height));
                this.volume = norm;
                this.isMuted = false;
                this.applyMasterGain();
                this.updateVolumeDrums(norm);
            };
            drum.addEventListener('pointerdown', (e) => {
                dragging = true;
                drum.setPointerCapture(e.pointerId);
                apply(e);
            });
            drum.addEventListener('pointermove', (e) => { if (dragging) apply(e); });
            drum.addEventListener('pointerup', () => { dragging = false; });
            drum.addEventListener('wheel', (e) => {
                e.preventDefault();
                this.volume = Math.max(0, Math.min(1, this.volume + (e.deltaY < 0 ? 0.06 : -0.06)));
                this.isMuted = false;
                this.applyMasterGain();
                this.updateVolumeDrums(this.volume);
            }, { passive: false });
        });
    }

    applyMasterGain() {
        const g = this.isMuted ? 0 : this.volume;
        if (this.masterGain && this.audioCtx) {
            this.masterGain.gain.setTargetAtTime(g, this.audioCtx.currentTime, 0.015);
        } else {
            this.audioEl.volume = g;
        }
    }

    updateVolumeDrums(norm) {
        const frame = Math.min(15, Math.max(0, Math.round(norm * 15)));
        const d1 = document.getElementById('aw-vol-drum1');
        const d2 = document.getElementById('aw-vol-drum2');
        d1.style.backgroundPosition = `${-frame * 35}px 0`;
        d2.style.backgroundPosition = `${-frame * 45}px 0`;
        const tip = `Volume (${Math.round(norm * 100)}%)`;
        d1.setAttribute('data-aw-tip', tip);
        d2.setAttribute('data-aw-tip', tip);
    }

    /* ========================================================================
       5. METADATA SEEK BAR (metaView 349x40)
       ======================================================================== */
    initMetaSeekBar() {
        const bar = document.getElementById('aw-seek-bar');
        let drag = false;
        const seekAt = (e) => {
            const r = bar.getBoundingClientRect();
            const norm = Math.max(0, Math.min(1, (e.clientX - r.left) / r.width));
            if (this.audioEl.duration && isFinite(this.audioEl.duration)) {
                this.audioEl.currentTime = norm * this.audioEl.duration;
            }
            document.getElementById('aw-seek-thumb').style.left = `${norm * 100}%`;
        };
        bar.addEventListener('pointerdown', (e) => { drag = true; bar.setPointerCapture(e.pointerId); seekAt(e); });
        bar.addEventListener('pointermove', (e) => { if (drag) seekAt(e); });
        bar.addEventListener('pointerup', () => { drag = false; });
    }

    /* ========================================================================
       6. 10-BAND ALIENWARE EQUALIZER (eqView 359x213 eq_back.png)
       ======================================================================== */
    init10BandHardwareEq() {
        const host = document.getElementById('aw-eq-sliders-host');
        host.innerHTML = '';
        const minY = 9;
        const maxY = 108;
        const gainToY = (g) => minY + ((14 - g) / 28) * (maxY - minY);

        AW_EQ_BANDS.forEach((band, idx) => {
            const slot = document.createElement('div');
            slot.className = 'aw-eq-slot';
            slot.style.left = `${band.left}px`;
            slot.title = band.label;

            const thumb = document.createElement('div');
            thumb.className = 'aw-eq-thumb';
            thumb.style.top = `${gainToY(this.currentGains[idx])}px`;

            slot.appendChild(thumb);
            host.appendChild(slot);
            this.eqThumbs.push({ slot, thumb, gainToY });

            let drag = false;
            const update = (e) => {
                const r = slot.getBoundingClientRect();
                const relY = Math.max(0, Math.min(1, (e.clientY - r.top) / r.height));
                const g = Math.round(14 - relY * 28);
                this.currentGains[idx] = g;
                thumb.style.top = `${gainToY(g)}px`;
                if (this.eqNodes[idx] && this.audioCtx) {
                    this.eqNodes[idx].gain.setTargetAtTime(g, this.audioCtx.currentTime, 0.02);
                }
                document.getElementById('aw-eq-preset-label').textContent = 'Custom';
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
            this.playClickSfx();
            this.currentPresetIdx = (pIdx + AW_EQ_PRESETS.length) % AW_EQ_PRESETS.length;
            const p = AW_EQ_PRESETS[this.currentPresetIdx];
            p.gains.forEach((g, idx) => {
                this.currentGains[idx] = g;
                this.eqThumbs[idx].thumb.style.top = `${this.eqThumbs[idx].gainToY(g)}px`;
                if (this.eqNodes[idx] && this.audioCtx) {
                    this.eqNodes[idx].gain.setTargetAtTime(g, this.audioCtx.currentTime, 0.02);
                }
            });
            document.getElementById('aw-eq-preset-label').textContent = p.name;
        };

        document.getElementById('btn-aw-eq-reset').addEventListener('click', () => applyPreset(AW_EQ_PRESETS.length - 1));
        document.getElementById('btn-aw-eq-prev').addEventListener('click', () => applyPreset(this.currentPresetIdx - 1));
        document.getElementById('btn-aw-eq-next').addEventListener('click', () => applyPreset(this.currentPresetIdx + 1));

        // Stereo Balance Slider
        const balTrack = document.getElementById('aw-balance-track');
        let dragBal = false;
        const setBal = (norm) => {
            this.balance = norm * 2 - 1;
            document.getElementById('aw-balance-thumb').style.left = `${norm * 100}%`;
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

        // SRS TruBass Toggle
        const srsBtn = document.getElementById('btn-aw-srs');
        srsBtn.addEventListener('click', () => {
            this.playClickSfx();
            this.srsActive = !this.srsActive;
            srsBtn.classList.toggle('active', this.srsActive);
            if (this.trubassNode && this.audioCtx) {
                this.trubassNode.gain.setTargetAtTime(this.srsActive ? 6.0 : 0, this.audioCtx.currentTime, 0.02);
            }
        });
    }

    /* ========================================================================
       7. DRAGGABLE SATELLITE POPUPS
       ======================================================================== */
    initPopups() {
        document.querySelectorAll('[data-aw-close]').forEach((btn) => {
            btn.addEventListener('click', () => {
                this.playClickSfx();
                const win = document.getElementById(btn.dataset.awClose);
                if (win) win.hidden = true;
            });
        });

        document.querySelectorAll('[data-aw-drag]').forEach((bar) => {
            let drag = false, sx = 0, sy = 0, ox = 0, oy = 0;
            bar.addEventListener('pointerdown', (e) => {
                if (e.target.closest('button')) return;
                const win = document.getElementById(bar.dataset.awDrag);
                drag = true;
                const r = win.getBoundingClientRect();
                sx = e.clientX; sy = e.clientY; ox = r.left; oy = r.top;
                this.topZ++;
                win.style.zIndex = String(this.topZ);
                bar.setPointerCapture(e.pointerId);
            });
            bar.addEventListener('pointermove', (e) => {
                if (!drag) return;
                const win = document.getElementById(bar.dataset.awDrag);
                win.style.left = `${Math.max(4, Math.min(window.innerWidth - 140, ox + (e.clientX - sx)))}px`;
                win.style.top = `${Math.max(50, Math.min(window.innerHeight - 60, oy + (e.clientY - sy)))}px`;
            });
            bar.addEventListener('pointerup', () => { drag = false; });
        });

        document.getElementById('btn-aw-pl-add').addEventListener('click', () => {
            if (window.pirateShell) window.pirateShell.openTrackGate(false);
        });

        this.visCanvas.addEventListener('click', () => {
            this.visModeIdx = (this.visModeIdx + 1) % 3;
        });
    }

    togglePopup(id, pos) {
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
            win.style.left = `${Math.max(6, Math.round((window.innerWidth - win.offsetWidth) / 2))}px`;
            win.style.top = pos === 'top' ? '54px' : `${Math.max(58, Math.round(window.innerHeight * 0.52))}px`;
            win.dataset.placed = '1';
        }
    }

    /* ========================================================================
       8. AUDIO PLAYBACK & UNIVERSAL TRACK LOADER SYNC
       ======================================================================== */
    play() {
        if (!this.audioEl.src) {
            if (window.pirateShell) window.pirateShell.openTrackGate(false);
            return;
        }
        this.playClickSfx();
        this.ensureAudioContext();
        this.audioEl.play().then(() => {
            this.isPlaying = true;
            document.getElementById('btn-aw-pause').hidden = false;
        }).catch(() => {});
    }

    pause() {
        this.playClickSfx();
        this.audioEl.pause();
        this.isPlaying = false;
        document.getElementById('btn-aw-pause').hidden = true;
    }

    stop() {
        this.playClickSfx();
        this.audioEl.pause();
        this.audioEl.currentTime = 0;
        this.isPlaying = false;
        document.getElementById('btn-aw-pause').hidden = true;
        document.getElementById('aw-visor-time').textContent = '00:00';
        document.getElementById('aw-seek-thumb').style.left = '0%';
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
        document.getElementById('hud-track-title').textContent = tr.title;
        this.renderPlaylist();
        this.play();
    }

    renderPlaylist() {
        const host = document.getElementById('aw-playlist-rows');
        host.innerHTML = '';
        this.tracks.forEach((tr, i) => {
            const row = document.createElement('div');
            row.className = `aw-pl-row${i === this.currentTrackIdx ? ' active' : ''}`;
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
            document.getElementById('aw-visor-time').textContent = fmt(cur);
            if (dur > 0) {
                document.getElementById('aw-seek-thumb').style.left = `${(cur / dur) * 100}%`;
            }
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
            document.getElementById('hud-track-title').textContent = 'NESSUNA TRACCIA';
        });
    }

    /* ========================================================================
       9. 60FPS ALIENWARE VISUALIZER WINDOW
       ======================================================================== */
    renderLoop(timestamp) {
        const visWin = document.getElementById('aw-vis-view');
        if (visWin && !visWin.hidden) {
            const t = timestamp * 0.001;
            const w = 296;
            const h = 178;
            const ctx = this.visCtx;
            let bass = 0;

            if (this.isPlaying && this.analyser && !this.fileProtocolDirectAudio) {
                this.analyser.getByteFrequencyData(this.freqData);
                this.analyser.getByteTimeDomainData(this.timeData);
                for (let i = 0; i < 12; i++) bass += this.freqData[i];
                bass /= 12;
            } else if (this.isPlaying) {
                const beat = Math.pow(Math.max(0, Math.sin(t * Math.PI * 4.1)), 3);
                for (let i = 0; i < 128; i++) {
                    this.freqData[i] = Math.min(255, Math.floor((90 + beat * 145) * Math.exp(-i * 0.024) + 45 * Math.sin(t * 7 + i * 0.35)));
                    this.timeData[i] = Math.floor(128 + (beat * 50 + 16) * Math.sin(t * 15 + i * 0.24));
                }
                bass = 95 + beat * 130;
            } else {
                this.freqData.fill(0);
                this.timeData.fill(128);
            }

            ctx.fillStyle = '#020509';
            ctx.fillRect(0, 0, w, h);

            if (this.visModeIdx === 0) {
                // WMP Cyan Fire Bars + Peak Caps
                const bars = 26;
                const step = Math.floor((w - 14) / bars);
                const bw = step - 2;
                const sx = Math.floor((w - bars * step) / 2);
                const by = h - 10;
                const maxH = h - 22;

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
                        ctx.fillStyle = r > 0.72 ? '#e0f2fe' : (r > 0.35 ? '#00d9ff' : '#0369a1');
                        ctx.fillRect(x, by - py - 2, bw, 2);
                    }
                    if (this.peakCaps[i] > 1) {
                        ctx.fillStyle = '#ffffff';
                        ctx.fillRect(x, Math.round(by - this.peakCaps[i] - 3), bw, 2);
                    }
                }
            } else if (this.visModeIdx === 1) {
                // Alien Sonar Radar
                const cx = w * 0.5, cy = h * 0.5, maxR = 72;
                ctx.strokeStyle = 'rgba(0, 217, 255, 0.25)';
                [24, 48, 72].forEach((r) => {
                    ctx.beginPath(); ctx.arc(cx, cy, r, 0, Math.PI * 2); ctx.stroke();
                });
                const sweep = t * 2.4;
                ctx.beginPath();
                ctx.moveTo(cx, cy);
                ctx.lineTo(cx + Math.cos(sweep) * maxR, cy + Math.sin(sweep) * maxR);
                ctx.strokeStyle = '#38bdf8';
                ctx.lineWidth = 2;
                ctx.stroke();

                ctx.beginPath();
                ctx.arc(cx, cy, 10 + (bass / 255) * 32, 0, Math.PI * 2);
                ctx.strokeStyle = '#e0f2fe';
                ctx.stroke();
            } else {
                // Cyan Scope
                ctx.beginPath();
                const slice = w / 127;
                for (let i = 0; i < 128; i++) {
                    const v = ((this.timeData[i] || 128) - 128) / 128;
                    const x = i * slice;
                    const y = h * 0.5 + v * (h * 0.38);
                    if (i === 0) ctx.moveTo(x, y);
                    else ctx.lineTo(x, y);
                }
                ctx.strokeStyle = '#00d9ff';
                ctx.lineWidth = 2;
                ctx.stroke();
            }
        }

        requestAnimationFrame((ts) => this.renderLoop(ts));
    }
}

window.addEventListener('DOMContentLoaded', () => {
    window.alienwareSkin = new AlienwareInvaderWmpSkin();
});
