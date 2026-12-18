/**
 * ============================================================================
 * WINDOWS MEDIA PLAYER CLASSIC (2000) — js/classic/classic.js
 * Faithful 1:1 Mobile-First Reconstruction of classic.wms & classic.js
 *
 * - Authentic transport state machine (Play/Pause/Stop enabled/disabled states)
 * - Seek slider (currentpos_thumb.png) & triangular Volume ramp (volume_thumb.png)
 * - Sticky Mute toggle (mute_down.png)
 * - Compact Audio Mode (176px) vs Full Visualization Mode (359px) via toggle_up.png
 * - Year-2000 WMP Visualizations inside videoview (Fire Bars + Peak Caps,
 *   Ambience, Scope, Classic WMP Logo)
 * - Live metadata & stereo indicator (icon_stereo.png) synced with universal
 *   pre-execution Track Loader ('pirate:trackloaded' event)
 * ============================================================================
 */

class WmpClassic2000Engine {
    constructor() {
        this.audioEl = document.getElementById('classic-audio');
        this.tooltipEl = document.getElementById('classic-tooltip');
        this.wmsView = document.getElementById('classic-wms-view');
        this.wmLogo = document.getElementById('classic-wmlogo');
        this.canvas = document.getElementById('classic-vis-canvas');
        this.ctx = this.canvas.getContext('2d');

        // Web Audio API
        this.audioCtx = null;
        this.sourceNode = null;
        this.gainNode = null;
        this.analyser = null;
        this.fileProtocolDirectAudio = false;

        // Player State
        this.playState = 'stopped'; // 'stopped' | 'playing' | 'paused'
        this.volume = 0.85;
        this.isMuted = false;
        this.compactMode = false;

        // Visualizations inside 285x183 videoview
        this.visModes = [
            { id: 'firebars', label: 'Visualization: Fire Bars' },
            { id: 'scope',    label: 'Visualization: Spike Scope' },
            { id: 'ambience', label: 'Visualization: Plenoptic' },
            { id: 'logo',     label: 'View: Windows Media Logo' }
        ];
        this.visIdx = 0;

        this.freqData = new Uint8Array(256);
        this.timeData = new Uint8Array(256);
        this.peakCaps = new Float32Array(32);
        this.peakVel = new Float32Array(32);

        this.init();
    }

    init() {
        this.initTooltips();
        this.initTransportControls();
        this.initSeekAndVolumeSliders();
        this.initMenusAndModeToggles();
        this.initAudioLifecycle();
        this.initTrackLoadedListener();

        this.updateTransportButtons();
        this.updateVolumeThumb();
        this.updateSeekThumb(0);

        requestAnimationFrame((ts) => this.renderLoop(ts));
    }

    /* ========================================================================
       1. CLASSIC WINDOWS 2000 TOOLTIPS (Desktop Pointer Hover)
       ======================================================================== */
    initTooltips() {
        document.querySelectorAll('[data-classic-tip]').forEach((el) => {
            el.addEventListener('pointerenter', (e) => {
                if (e.pointerType === 'touch') return;
                const tip = el.getAttribute('data-classic-tip');
                if (tip) this.showTooltip(tip, e.clientX, e.clientY);
            });
            el.addEventListener('pointermove', (e) => {
                if (e.pointerType === 'touch') return;
                const tip = el.getAttribute('data-classic-tip');
                if (tip) this.moveTooltip(e.clientX, e.clientY, tip);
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
        this.tooltipEl.style.left = `${Math.min(window.innerWidth - 150, x + 12)}px`;
        this.tooltipEl.style.top = `${Math.min(window.innerHeight - 28, y + 18)}px`;
    }

    hideTooltip() {
        this.tooltipEl.hidden = true;
    }

    /* ========================================================================
       2. WEB AUDIO API GRAPH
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
            this.gainNode = this.audioCtx.createGain();
            this.gainNode.gain.value = this.isMuted ? 0 : this.volume;

            this.analyser = this.audioCtx.createAnalyser();
            this.analyser.fftSize = 512;
            this.analyser.smoothingTimeConstant = 0.78;
            this.freqData = new Uint8Array(this.analyser.frequencyBinCount);
            this.timeData = new Uint8Array(this.analyser.frequencyBinCount);

            this.sourceNode.connect(this.gainNode);
            this.gainNode.connect(this.analyser);
            this.analyser.connect(this.audioCtx.destination);
        }

        if (this.audioCtx.state === 'suspended') {
            this.audioCtx.resume();
        }
    }

    /* ========================================================================
       3. TRANSPORT BUTTONS (Play, Pause, Stop, Prev, RW, FFW, Next, Mute)
       ======================================================================== */
    initTransportControls() {
        document.getElementById('btn-classic-play').addEventListener('click', () => this.play());
        document.getElementById('btn-classic-pause').addEventListener('click', () => this.pause());
        document.getElementById('btn-classic-stop').addEventListener('click', () => this.stop());

        document.getElementById('btn-classic-prev').addEventListener('click', () => {
            if (window.pirateShell && window.pirateShell.tracks.length > 1) {
                window.pirateShell.prevTrack(true);
            } else {
                this.audioEl.currentTime = 0;
                this.updateSeekThumb(0);
            }
        });

        document.getElementById('btn-classic-rw').addEventListener('click', () => {
            this.audioEl.currentTime = Math.max(0, (this.audioEl.currentTime || 0) - 5);
        });

        document.getElementById('btn-classic-ffw').addEventListener('click', () => {
            const dur = this.audioEl.duration || 0;
            if (dur > 0) {
                this.audioEl.currentTime = Math.min(dur, (this.audioEl.currentTime || 0) + 5);
            }
        });

        document.getElementById('btn-classic-next').addEventListener('click', () => {
            if (window.pirateShell && window.pirateShell.tracks.length > 1) {
                window.pirateShell.nextTrack(true);
            } else if (window.pirateShell) {
                window.pirateShell.openTrackGate(false);
            } else {
                this.audioEl.currentTime = 0;
            }
        });

        const muteBtn = document.getElementById('btn-classic-mute');
        muteBtn.addEventListener('click', () => {
            this.isMuted = !this.isMuted;
            muteBtn.classList.toggle('is-muted', this.isMuted);
            this.applyGain();
        });
    }

    play() {
        if (!this.audioEl.src) {
            if (window.pirateShell) window.pirateShell.openTrackGate();
            return;
        }
        this.ensureAudioContext();
        this.audioEl.play().then(() => {
            this.playState = 'playing';
            this.updateTransportButtons();
        }).catch(() => {});
    }

    pause() {
        if (this.playState === 'playing') {
            this.audioEl.pause();
            this.playState = 'paused';
            this.updateTransportButtons();
        } else if (this.playState === 'paused') {
            this.play();
        }
    }

    stop() {
        this.audioEl.pause();
        this.audioEl.currentTime = 0;
        this.playState = 'stopped';
        this.updateSeekThumb(0);
        this.updateTransportButtons();
    }

    updateTransportButtons() {
        const isPlaying = this.playState === 'playing';
        const isPaused = this.playState === 'paused';
        const isStopped = this.playState === 'stopped';

        document.getElementById('btn-classic-play').disabled = isPlaying;
        document.getElementById('btn-classic-pause').disabled = isStopped;
        document.getElementById('btn-classic-stop').disabled = isStopped;

        // Stereo icon & Status text (exact match to StartPlaying / StopPlaying in classic.js L385-409)
        const stereoEl = document.getElementById('classic-stereo-icon');
        stereoEl.classList.toggle('active', isPlaying || isPaused);

        const statusEl = document.getElementById('classic-status');
        if (isPlaying) statusEl.textContent = 'Playing';
        else if (isPaused) statusEl.textContent = 'Paused';
        else statusEl.textContent = this.audioEl.src ? 'Stopped' : 'Ready';

        // Show WMP Logo when stopped or when 'logo' mode selected
        const showLogo = isStopped || this.visModes[this.visIdx].id === 'logo';
        this.wmLogo.classList.toggle('hidden', !showLogo);
    }

    /* ========================================================================
       4. SEEK BAR (borderSize=7) & TRIANGULAR VOLUME RAMP SLIDER
       ======================================================================== */
    initSeekAndVolumeSliders() {
        // Seek Slider (usable thumb range inside 275px track: 7px .. 268px)
        const seekTrack = document.getElementById('classic-seek-track');
        let draggingSeek = false;

        const seekAtEvent = (e) => {
            const rect = seekTrack.getBoundingClientRect();
            const norm = Math.max(0, Math.min(1, (e.clientX - rect.left) / rect.width));
            if (this.audioEl.duration && isFinite(this.audioEl.duration)) {
                this.audioEl.currentTime = norm * this.audioEl.duration;
            }
            this.updateSeekThumb(norm);
        };

        seekTrack.addEventListener('pointerdown', (e) => {
            draggingSeek = true;
            seekTrack.setPointerCapture(e.pointerId);
            seekAtEvent(e);
        });
        seekTrack.addEventListener('pointermove', (e) => {
            if (draggingSeek) seekAtEvent(e);
        });
        seekTrack.addEventListener('pointerup', () => {
            draggingSeek = false;
        });

        // Volume Slider (49px wide, thumb is 10px wide -> left 0..39px)
        const volTrack = document.getElementById('classic-vol-track');
        let draggingVol = false;

        const volAtEvent = (e) => {
            const rect = volTrack.getBoundingClientRect();
            const norm = Math.max(0, Math.min(1, (e.clientX - rect.left) / rect.width));
            this.volume = norm;
            if (this.isMuted && norm > 0) {
                this.isMuted = false;
                document.getElementById('btn-classic-mute').classList.remove('is-muted');
            }
            this.applyGain();
            this.updateVolumeThumb();
        };

        volTrack.addEventListener('pointerdown', (e) => {
            draggingVol = true;
            volTrack.setPointerCapture(e.pointerId);
            volAtEvent(e);
        });
        volTrack.addEventListener('pointermove', (e) => {
            if (draggingVol) volAtEvent(e);
        });
        volTrack.addEventListener('pointerup', () => {
            draggingVol = false;
        });
    }

    applyGain() {
        const effective = this.isMuted ? 0 : this.volume;
        if (this.gainNode && this.audioCtx) {
            this.gainNode.gain.setTargetAtTime(effective, this.audioCtx.currentTime, 0.015);
        } else {
            this.audioEl.volume = effective;
        }
    }

    updateVolumeThumb() {
        const thumb = document.getElementById('classic-vol-thumb');
        const px = Math.round(this.volume * 39);
        thumb.style.left = `${px}px`;
        document.getElementById('classic-vol-track').setAttribute('data-classic-tip', `Volume (${Math.round(this.volume * 100)}%)`);
    }

    updateSeekThumb(norm) {
        const thumb = document.getElementById('classic-seek-thumb');
        // Inside border-width: 0 7px, client area is 261px (0..261px)
        const px = Math.round(Math.max(0, Math.min(1, norm)) * 261);
        thumb.style.left = `${px}px`;
    }

    /* ========================================================================
       5. COMPACT MODE TOGGLE (toggle_up.png) & WIN2000 MENU STRIP
       ======================================================================== */
    initMenusAndModeToggles() {
        const toggleCompact = () => {
            this.compactMode = !this.compactMode;
            this.wmsView.classList.toggle('compact-mode', this.compactMode);
        };

        const cycleVis = () => {
            if (this.compactMode) {
                this.compactMode = false;
                this.wmsView.classList.remove('compact-mode');
            }
            this.visIdx = (this.visIdx + 1) % this.visModes.length;
            document.getElementById('classic-vis-label').textContent = this.visModes[this.visIdx].label;
            this.updateTransportButtons();
        };

        document.getElementById('btn-classic-toggle').addEventListener('click', toggleCompact);
        document.getElementById('btn-win-min').addEventListener('click', toggleCompact);
        document.getElementById('btn-win-max').addEventListener('click', cycleVis);
        document.getElementById('btn-win-close').addEventListener('click', () => this.stop());
        document.getElementById('classic-videoview').addEventListener('click', cycleVis);

        // Win2000 Menubar actions
        document.getElementById('menu-classic-file').addEventListener('click', () => {
            if (window.pirateShell) window.pirateShell.openTrackGate();
        });
        document.getElementById('menu-classic-view').addEventListener('click', cycleVis);
        document.getElementById('menu-classic-play').addEventListener('click', () => {
            if (this.playState === 'playing') this.pause();
            else this.play();
        });
        document.getElementById('menu-classic-fav').addEventListener('click', () => {
            if (window.pirateShell) window.pirateShell.openPlayerDrawer();
        });
        document.getElementById('menu-classic-help').addEventListener('click', () => {
            document.getElementById('classic-status').textContent = 'WMP Classic Skin ©2000 Microsoft';
        });
    }

    /* ========================================================================
       6. AUDIO METADATA, TIMER & UNIVERSAL TRACK GATE SYNC
       ======================================================================== */
    initAudioLifecycle() {
        const fmt = (s) => {
            if (!isFinite(s) || s < 0) return '00:00';
            return `${String(Math.floor(s / 60)).padStart(2, '0')}:${String(Math.floor(s % 60)).padStart(2, '0')}`;
        };

        const updateTime = () => {
            const cur = this.audioEl.currentTime || 0;
            const dur = this.audioEl.duration || 0;
            document.getElementById('classic-time').textContent = `${fmt(cur)} / ${fmt(dur)}`;
            if (dur > 0) {
                this.updateSeekThumb(cur / dur);
            }
        };

        this.audioEl.addEventListener('timeupdate', updateTime);
        this.audioEl.addEventListener('loadedmetadata', updateTime);
        this.audioEl.addEventListener('ended', () => {
            if (window.pirateShell && window.pirateShell.handleTrackEnded()) return;
            this.stop();
        });
    }

    initTrackLoadedListener() {
        window.addEventListener('pirate:trackloaded', (e) => {
            const d = e.detail || {};
            this.stop();
            document.getElementById('classic-clip').textContent = d.title || 'Audio Track';
            document.getElementById('classic-author').textContent = d.artist || 'Local Audio File';
            document.getElementById('classic-show').textContent = d.isDemo ? 'Pirate Radio Demo Archive' : 'User Local Media';
            document.getElementById('classic-copyright').textContent = d.sizeLabel ? `${d.sizeLabel} // Stereo PCM` : '©2000 Microsoft Corp.';
            document.getElementById('classic-window-title').textContent = `${d.title || 'Media'} - Windows Media Player`;
            document.getElementById('classic-status').textContent = 'Ready';
            if (d.autoPlay) {
                this.play();
            }
        });

        window.addEventListener('pirate:trackcleared', () => {
            this.stop();
            document.getElementById('classic-clip').textContent = 'Nessuna traccia';
            document.getElementById('classic-author').textContent = 'Trascina o aggiungi un brano';
            document.getElementById('classic-window-title').textContent = 'Windows Media Player';
            document.getElementById('classic-status').textContent = 'Waiting for Media';
        });
    }

    /* ========================================================================
       7. 60FPS YEAR-2000 WINDOWS MEDIA PLAYER VISUALIZATIONS
       ======================================================================== */
    renderLoop(timestamp) {
        const t = timestamp * 0.001;
        const w = 285;
        const h = 183;
        const ctx = this.ctx;

        if (!this.compactMode) {
            const isPlaying = this.playState === 'playing';
            let bass = 0;

            if (isPlaying && this.analyser && !this.fileProtocolDirectAudio) {
                this.analyser.getByteFrequencyData(this.freqData);
                this.analyser.getByteTimeDomainData(this.timeData);
                for (let i = 0; i < 14; i++) bass += this.freqData[i];
                bass /= 14;
            } else if (isPlaying) {
                const beat = Math.pow(Math.max(0, Math.sin(t * Math.PI * 4.13)), 3);
                for (let i = 0; i < 128; i++) {
                    this.freqData[i] = Math.min(255, Math.floor((90 + beat * 145) * Math.exp(-i * 0.022) + 45 * Math.sin(t * 7 + i * 0.4)));
                    this.timeData[i] = Math.floor(128 + (beat * 52 + 16) * Math.sin(t * 15 + i * 0.24));
                }
                bass = 95 + beat * 130;
            }

            const mode = this.visModes[this.visIdx].id;
            if (!isPlaying || mode === 'logo') {
                ctx.fillStyle = '#000000';
                ctx.fillRect(0, 0, w, h);
            } else if (mode === 'firebars') {
                ctx.fillStyle = '#000000';
                ctx.fillRect(0, 0, w, h);

                const numBars = 28;
                const step = Math.floor((w - 16) / numBars);
                const barW = step - 2;
                const startX = Math.floor((w - numBars * step) / 2);
                const bottomY = h - 10;
                const maxH = h - 24;

                for (let i = 0; i < numBars; i++) {
                    const val = (this.freqData[i * 3] || 0) / 255;
                    const barH = Math.floor(val * maxH);
                    const x = startX + i * step;

                    if (barH >= this.peakCaps[i]) {
                        this.peakCaps[i] = barH;
                        this.peakVel[i] = 0;
                    } else {
                        this.peakVel[i] += 0.16;
                        this.peakCaps[i] = Math.max(0, this.peakCaps[i] - this.peakVel[i]);
                    }

                    // Classic WMP 2000 segmented bars (Green -> Yellow -> Red-Orange)
                    for (let py = 0; py < barH; py += 3) {
                        const r = py / maxH;
                        if (r > 0.75) ctx.fillStyle = '#ff3300';
                        else if (r > 0.45) ctx.fillStyle = '#ffff00';
                        else ctx.fillStyle = '#00cc00';
                        ctx.fillRect(x, bottomY - py - 2, barW, 2);
                    }

                    if (this.peakCaps[i] > 1) {
                        ctx.fillStyle = '#ffffff';
                        ctx.fillRect(x, Math.round(bottomY - this.peakCaps[i] - 3), barW, 2);
                    }
                }
            } else if (mode === 'scope') {
                ctx.fillStyle = 'rgba(0, 0, 0, 0.32)';
                ctx.fillRect(0, 0, w, h);

                ctx.beginPath();
                const slice = w / 127;
                for (let i = 0; i < 128; i++) {
                    const v = ((this.timeData[i] || 128) - 128) / 128;
                    const x = i * slice;
                    const y = h * 0.5 + v * (h * 0.4);
                    if (i === 0) ctx.moveTo(x, y);
                    else ctx.lineTo(x, y);
                }
                ctx.strokeStyle = '#00ff66';
                ctx.lineWidth = 2;
                ctx.stroke();
            } else {
                // Plenoptic / Ambience rings
                ctx.fillStyle = 'rgba(0, 0, 0, 0.18)';
                ctx.fillRect(0, 0, w, h);
                const cx = w * 0.5;
                const cy = h * 0.5;
                const baseR = 20 + (bass / 255) * 44;

                for (let k = 0; k < 3; k++) {
                    ctx.beginPath();
                    for (let i = 0; i <= 36; i++) {
                        const ang = (i / 36) * Math.PI * 2 + t * (k % 2 ? -1 : 1.2);
                        const amp = (this.freqData[(i * 2 + k * 9) % 64] / 255) * 24;
                        const rad = baseR * (0.6 + k * 0.28) + amp;
                        const px = cx + Math.cos(ang) * rad;
                        const py = cy + Math.sin(ang) * rad;
                        if (i === 0) ctx.moveTo(px, py);
                        else ctx.lineTo(px, py);
                    }
                    ctx.closePath();
                    ctx.strokeStyle = ['#38bdf8', '#a855f7', '#facc15'][k];
                    ctx.lineWidth = 1.6;
                    ctx.stroke();
                }
            }
        }

        requestAnimationFrame((ts) => this.renderLoop(ts));
    }
}

window.addEventListener('DOMContentLoaded', () => {
    window.classicPlayer = new WmpClassic2000Engine();
});
