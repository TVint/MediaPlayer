/**
 * ============================================================================
 * HEADSPACE FOR WINDOWS MEDIA PLAYER 7 (©2000 Microsoft Corporation)
 * File: js/headspace/headspace.js
 *
 * - 1:1 behavioral port of headspace.js & headspace.wms
 * - Sliding Left Ear (10-Band Web Audio EQ + Stereo Balance + Volume + reset)
 * - Sliding Right Ear (Green LCD Playlist synced with Universal Right Tracklist)
 * - Sliding Forehead Visualization Chooser (viz_drop.png) with 6 WMP7 presets
 * - 60fps real-time AnalyserNode canvas visualizations behind the android visor
 * ============================================================================
 */

class HeadspaceWMP7Player {
    constructor() {
        this.audioEl = document.getElementById('headspace-audio');
        this.canvas = document.getElementById('hs-vis-canvas');
        this.ctx = this.canvas.getContext('2d');
        this.scalerEl = document.getElementById('hs-view-scaler');

        // Authentic WMP7 Headspace Drawer State
        this.eqIsOpen = false;
        this.plIsOpen = false;
        this.visIsOpen = false;
        this.isPlaying = false;
        this.volume = 0.85;
        this.balance = 0.0; // -1.0 (Left) .. +1.0 (Right)
        this.isSeeking = false;

        // 10-Band WMP7 Graphic Equalizer Frequencies (Hz)
        this.eqFreqs = [31, 63, 125, 250, 500, 1000, 2000, 4000, 8000, 16000];
        this.eqLabels = ['31Hz', '63Hz', '125Hz', '250Hz', '500Hz', '1kHz', '2kHz', '4kHz', '8kHz', '16kHz'];
        this.eqGains = new Array(10).fill(0);

        // Classic WMP7 Visualizations
        this.visPresets = [
            { id: 'ambience', title: 'Ambience: Water' },
            { id: 'bars',     title: 'Bars: Fire Storm' },
            { id: 'scope',    title: 'Plenoptic: Scope' },
            { id: 'battery',  title: 'Battery: Random' },
            { id: 'spikes',   title: 'Spikes: Plasma' },
            { id: 'matrix',   title: 'Headspace: Matrix' }
        ];
        this.visIdx = 0;
        this.peakCaps = new Float32Array(28);

        // Web Audio API DSP Graph
        this.audioCtx = null;
        this.sourceNode = null;
        this.eqNodes = [];
        this.pannerNode = null;
        this.gainNode = null;
        this.analyser = null;
        this.freqData = new Uint8Array(128);
        this.timeData = new Uint8Array(128);
        this.fileProtocolDirectAudio = false;

        // Synced Playlist Mirror
        this.tracks = [];
        this.currentTrackIdx = -1;

        this.init();
    }

    init() {
        this.initTooltips();
        this.initHeadControls();
        this.initEqDrawer();
        this.initPlDrawer();
        this.initSeekBar();
        this.initAudioAndShellSync();

        requestAnimationFrame((ts) => this.renderLoop(ts));
    }

    /* ========================================================================
       1. WEB AUDIO API ENGINE (10-Band EQ + Stereo Balance + Gain + Analyser)
       ======================================================================== */
    ensureAudioContext() {
        if (!this.audioCtx) {
            const Ctx = window.AudioContext || window.webkitAudioContext;
            this.audioCtx = new Ctx();
            this.analyser = this.audioCtx.createAnalyser();
            this.analyser.fftSize = 256;
            this.analyser.smoothingTimeConstant = 0.78;

            this.gainNode = this.audioCtx.createGain();
            this.gainNode.gain.value = this.volume;

            if (this.audioCtx.createStereoPanner) {
                this.pannerNode = this.audioCtx.createStereoPanner();
                this.pannerNode.pan.value = this.balance;
            }

            this.eqNodes = this.eqFreqs.map((freq, idx) => {
                const f = this.audioCtx.createBiquadFilter();
                f.type = idx === 0 ? 'lowshelf' : (idx === 9 ? 'highshelf' : 'peaking');
                f.frequency.value = freq;
                f.Q.value = 1.4;
                f.gain.value = this.eqGains[idx];
                return f;
            });

            try {
                this.sourceNode = this.audioCtx.createMediaElementSource(this.audioEl);
                let node = this.sourceNode;
                this.eqNodes.forEach((f) => {
                    node.connect(f);
                    node = f;
                });
                if (this.pannerNode) {
                    node.connect(this.pannerNode);
                    node = this.pannerNode;
                }
                node.connect(this.gainNode);
                this.gainNode.connect(this.analyser);
                this.analyser.connect(this.audioCtx.destination);
            } catch (_) {
                this.fileProtocolDirectAudio = true;
                this.audioEl.volume = this.volume;
            }
        }
        if (this.audioCtx.state === 'suspended') {
            this.audioCtx.resume();
        }
    }

    applyVolume() {
        if (this.gainNode && !this.fileProtocolDirectAudio) {
            this.gainNode.gain.setTargetAtTime(this.volume, this.audioCtx.currentTime, 0.015);
        } else {
            this.audioEl.volume = this.volume;
        }
    }

    applyBalance() {
        if (this.pannerNode && this.audioCtx) {
            this.pannerNode.pan.setTargetAtTime(this.balance, this.audioCtx.currentTime, 0.015);
        }
    }

    /* ========================================================================
       2. WINDOWS 2000 PIXEL TOOLTIPS
       ======================================================================== */
    initTooltips() {
        const tipEl = document.getElementById('hs-tooltip');
        document.addEventListener('pointermove', (e) => {
            const target = e.target && e.target.closest ? e.target.closest('[data-hs-tip]') : null;
            if (!target) {
                tipEl.hidden = true;
                return;
            }
            const text = target.getAttribute('data-hs-tip');
            if (!text) {
                tipEl.hidden = true;
                return;
            }
            tipEl.textContent = text;
            tipEl.hidden = false;
            tipEl.style.left = `${Math.min(window.innerWidth - tipEl.offsetWidth - 8, e.clientX + 12)}px`;
            tipEl.style.top = `${Math.min(window.innerHeight - 24, e.clientY + 16)}px`;
        });
    }

    /* ========================================================================
       3. FOREHEAD & CHEEK CONTROLS (headspace.wms)
       ======================================================================== */
    initHeadControls() {
        // Minimize (close all drawers) & Close (stop + close drawers)
        document.getElementById('btn-hs-min').addEventListener('click', () => {
            if (this.eqIsOpen) this.toggleEqDrawer();
            if (this.plIsOpen) this.togglePlDrawer();
            if (this.visIsOpen) this.toggleVisDrop();
        });

        document.getElementById('btn-hs-close').addEventListener('click', () => {
            this.stop();
            if (this.eqIsOpen) this.toggleEqDrawer();
            if (this.plIsOpen) this.togglePlDrawer();
            if (this.visIsOpen) this.toggleVisDrop();
        });

        // Play / Pause / Stop / Prev / Next / Vis Chooser
        document.getElementById('btn-hs-play').addEventListener('click', () => this.play());
        document.getElementById('btn-hs-pause').addEventListener('click', () => this.pause());
        document.getElementById('btn-hs-stop').addEventListener('click', () => this.stop());

        document.getElementById('btn-hs-prev').addEventListener('click', () => {
            if (window.pirateShell) window.pirateShell.prevTrack(true);
            else this.audioEl.currentTime = 0;
        });
        document.getElementById('btn-hs-next').addEventListener('click', () => {
            if (window.pirateShell) window.pirateShell.nextTrack(true);
        });

        document.getElementById('btn-hs-vis').addEventListener('click', () => this.toggleVisDrop());
        document.getElementById('btn-hs-vis-close').addEventListener('click', () => this.toggleVisDrop());
        document.getElementById('btn-hs-vis-prev').addEventListener('click', () => this.cycleVis(-1));
        document.getElementById('btn-hs-vis-next').addEventListener('click', () => this.cycleVis(1));
        document.getElementById('hs-visor-wrap').addEventListener('click', () => this.cycleVis(1));

        // Cheek EQ & PL toggles
        document.getElementById('btn-hs-eq').addEventListener('click', () => this.toggleEqDrawer());
        document.getElementById('btn-hs-pl').addEventListener('click', () => this.togglePlDrawer());

        // Chin Theme button -> toggle universal Right Drag-and-Drop Tracklist
        document.getElementById('btn-hs-theme').addEventListener('click', () => {
            if (window.pirateShell) window.pirateShell.togglePlaylistPanel();
        });
    }

    toggleVisDrop() {
        this.visIsOpen = !this.visIsOpen;
        document.getElementById('hs-vis-drop').classList.toggle('open', this.visIsOpen);
        document.getElementById('btn-hs-vis').setAttribute(
            'data-hs-tip',
            this.visIsOpen ? 'Close visualization chooser' : 'Open visualization chooser'
        );
    }

    cycleVis(delta) {
        this.visIdx = (this.visIdx + delta + this.visPresets.length) % this.visPresets.length;
        this.peakCaps.fill(0);
        document.getElementById('hs-vis-preset-title').textContent = this.visPresets[this.visIdx].title;
    }

    /* ========================================================================
       4. SLIDING LEFT EAR: BALANCE, VOLUME & 10-BAND GRAPHIC EQ
       ======================================================================== */
    initEqDrawer() {
        const toggle = () => this.toggleEqDrawer();
        document.getElementById('btn-hs-eq-handle').addEventListener('click', toggle);
        document.getElementById('btn-hs-eq-close').addEventListener('click', toggle);

        // Balance Horizontal Slider (-100..+100)
        const balSlider = document.getElementById('hs-balance-slider');
        const balThumb = document.getElementById('hs-balance-thumb');
        const setBalanceFromClientX = (clientX) => {
            const rect = balSlider.getBoundingClientRect();
            const norm = Math.max(0, Math.min(1, (clientX - rect.left) / rect.width));
            let val = norm * 2 - 1;
            if (Math.abs(val) < 0.08) val = 0; // Center detent
            this.balance = val;
            const thumbX = ((val + 1) / 2) * (71 - 9);
            balThumb.style.left = `${thumbX.toFixed(1)}px`;
            const pct = Math.round(val * 100);
            const label = pct === 0 ? 'Center' : (pct < 0 ? `Left ${Math.abs(pct)}%` : `Right ${pct}%`);
            balSlider.setAttribute('data-hs-tip', `Balance: ${label}`);
            this.applyBalance();
        };
        this.bindPointerDrag(balSlider, (e) => setBalanceFromClientX(e.clientX));
        balSlider.addEventListener('dblclick', () => {
            this.balance = 0;
            balThumb.style.left = `${(71 - 9) / 2}px`;
            balSlider.setAttribute('data-hs-tip', 'Balance: Center');
            this.applyBalance();
        });

        // Volume Horizontal Slider (0..100)
        const volSlider = document.getElementById('hs-volume-slider');
        const volThumb = document.getElementById('hs-volume-thumb');
        const updateVolThumb = () => {
            volThumb.style.left = `${(this.volume * (71 - 9)).toFixed(1)}px`;
            volSlider.setAttribute('data-hs-tip', `Volume: ${Math.round(this.volume * 100)}%`);
        };
        updateVolThumb();
        this.bindPointerDrag(volSlider, (e) => {
            const rect = volSlider.getBoundingClientRect();
            this.volume = Math.max(0, Math.min(1, (e.clientX - rect.left) / rect.width));
            updateVolThumb();
            this.applyVolume();
        });

        // 10-Band Vertical Graphic Equalizer Sliders (left: 11 + i*15, top: 44, height: 76)
        const host = document.getElementById('hs-eq-bands-host');
        this.eqThumbs = [];
        this.eqFreqs.forEach((_, idx) => {
            const slot = document.createElement('div');
            slot.className = 'hs-v-slider';
            slot.style.left = `${11 + idx * 15}px`;
            slot.setAttribute('data-hs-tip', `${this.eqLabels[idx]}: 0 dB`);

            const thumb = document.createElement('div');
            thumb.className = 'hs-v-thumb';
            slot.appendChild(thumb);
            host.appendChild(slot);
            this.eqThumbs.push({ slot, thumb });

            const updateBand = (clientY) => {
                const rect = slot.getBoundingClientRect();
                const norm = Math.max(0, Math.min(1, 1 - (clientY - rect.top) / rect.height));
                const gainDb = (norm * 28) - 14; // -14..+14 dB exact headspace.wms range
                this.setEqBand(idx, gainDb);
            };
            this.bindPointerDrag(slot, (e) => updateBand(e.clientY));
            slot.addEventListener('dblclick', () => this.setEqBand(idx, 0));
        });

        // Reset link
        document.getElementById('btn-hs-eq-reset').addEventListener('click', () => {
            for (let i = 0; i < 10; i++) this.setEqBand(i, 0);
            this.balance = 0;
            balThumb.style.left = `${(71 - 9) / 2}px`;
            balSlider.setAttribute('data-hs-tip', 'Balance: Center');
            this.applyBalance();
        });
    }

    setEqBand(idx, gainDb) {
        const clamped = Math.max(-14, Math.min(14, gainDb));
        this.eqGains[idx] = clamped;
        const norm = (clamped + 14) / 28; // 0..1
        const topPx = (1 - norm) * (76 - 11);
        const item = this.eqThumbs[idx];
        if (item) {
            item.thumb.style.top = `${topPx.toFixed(1)}px`;
            const sign = clamped > 0.2 ? '+' : '';
            item.slot.setAttribute('data-hs-tip', `${this.eqLabels[idx]}: ${sign}${clamped.toFixed(1)} dB`);
        }
        if (this.eqNodes[idx] && this.audioCtx) {
            this.eqNodes[idx].gain.setTargetAtTime(clamped, this.audioCtx.currentTime, 0.02);
        }
    }

    toggleEqDrawer() {
        this.eqIsOpen = !this.eqIsOpen;
        const ear = document.getElementById('hs-eq-ear');
        const view = document.getElementById('hs-eq-view');
        const closeBtn = document.getElementById('btn-hs-eq-close');
        const cheekBtn = document.getElementById('btn-hs-eq');
        const handleBtn = document.getElementById('btn-hs-eq-handle');

        ear.classList.toggle('open', this.eqIsOpen);
        cheekBtn.classList.toggle('active', this.eqIsOpen);
        this.scalerEl.classList.toggle('eq-open', this.eqIsOpen);

        const tip = this.eqIsOpen ? 'Close graphic equalizer controls' : 'Open graphic equalizer controls';
        cheekBtn.setAttribute('data-hs-tip', tip);
        handleBtn.setAttribute('data-hs-tip', tip);

        if (this.eqIsOpen) {
            view.hidden = false;
            closeBtn.hidden = false;
        } else {
            setTimeout(() => {
                if (!this.eqIsOpen) {
                    view.hidden = true;
                    closeBtn.hidden = true;
                }
            }, 170);
        }
    }

    /* ========================================================================
       5. SLIDING RIGHT EAR: GREEN-LCD PLAYLIST DRAWER
       ======================================================================== */
    initPlDrawer() {
        const toggle = () => this.togglePlDrawer();
        document.getElementById('btn-hs-pl-handle').addEventListener('click', toggle);
        document.getElementById('btn-hs-pl-close').addEventListener('click', toggle);
        document.getElementById('btn-hs-pl-add').addEventListener('click', () => {
            if (window.pirateShell) window.pirateShell.openTrackGate(false);
        });
    }

    togglePlDrawer() {
        this.plIsOpen = !this.plIsOpen;
        const ear = document.getElementById('hs-pl-ear');
        const view = document.getElementById('hs-pl-view');
        const closeBtn = document.getElementById('btn-hs-pl-close');
        const cheekBtn = document.getElementById('btn-hs-pl');
        const handleBtn = document.getElementById('btn-hs-pl-handle');

        ear.classList.toggle('open', this.plIsOpen);
        cheekBtn.classList.toggle('active', this.plIsOpen);
        this.scalerEl.classList.toggle('pl-open', this.plIsOpen);

        const tip = this.plIsOpen ? 'Close playlist' : 'Open playlist';
        cheekBtn.setAttribute('data-hs-tip', tip);
        handleBtn.setAttribute('data-hs-tip', tip);

        if (this.plIsOpen) {
            view.hidden = false;
            closeBtn.hidden = false;
        } else {
            setTimeout(() => {
                if (!this.plIsOpen) {
                    view.hidden = true;
                    closeBtn.hidden = true;
                }
            }, 170);
        }
    }

    renderGreenPlaylist() {
        const host = document.getElementById('hs-pl-rows');
        if (!host) return;
        host.innerHTML = '';

        if (!this.tracks.length) {
            host.innerHTML = '<div style="font-size:8.5px; color:#9ef161; padding:8px 4px; opacity:0.8;">Nessuna traccia</div>';
            return;
        }

        this.tracks.forEach((tr, i) => {
            const row = document.createElement('div');
            row.className = `hs-pl-row${i === this.currentTrackIdx ? ' active' : ''}`;
            const dur = tr.durationLabel && tr.durationLabel !== '--:--' ? tr.durationLabel : '';
            row.innerHTML = `
                <span class="hs-pl-row-name">${String(i + 1).padStart(2, '0')}. ${tr.title}</span>
                <span class="hs-pl-row-dur">${dur}</span>
            `;
            row.addEventListener('click', () => {
                if (window.pirateShell) window.pirateShell.selectTrack(i, true);
            });
            host.appendChild(row);
        });
    }

    /* ========================================================================
       6. MOUTH PROGRESS / SEEK BAR
       ======================================================================== */
    initSeekBar() {
        const bar = document.getElementById('hs-seek-bar');
        const seekTo = (clientX) => {
            const rect = bar.getBoundingClientRect();
            const ratio = Math.max(0, Math.min(1, (clientX - rect.left) / rect.width));
            this.updateSeekUI(ratio);
            if (isFinite(this.audioEl.duration) && this.audioEl.duration > 0) {
                this.audioEl.currentTime = ratio * this.audioEl.duration;
            }
        };

        bar.addEventListener('pointerdown', (e) => {
            e.preventDefault();
            bar.setPointerCapture(e.pointerId);
            this.isSeeking = true;
            bar.classList.add('dragging');
            seekTo(e.clientX);
        });
        bar.addEventListener('pointermove', (e) => {
            if (this.isSeeking) seekTo(e.clientX);
        });
        const end = () => {
            this.isSeeking = false;
            bar.classList.remove('dragging');
        };
        bar.addEventListener('pointerup', end);
        bar.addEventListener('pointercancel', end);
    }

    updateSeekUI(ratio) {
        const clamped = Math.max(0, Math.min(1, ratio || 0));
        document.getElementById('hs-seek-fill').style.width = `${(clamped * 100).toFixed(1)}%`;
        document.getElementById('hs-seek-thumb').style.left = `${(clamped * (163 - 18)).toFixed(1)}px`;
    }

    bindPointerDrag(el, onUpdate) {
        let active = false;
        el.addEventListener('pointerdown', (e) => {
            e.preventDefault();
            el.setPointerCapture(e.pointerId);
            active = true;
            onUpdate(e);
        });
        el.addEventListener('pointermove', (e) => {
            if (active) onUpdate(e);
        });
        const stop = () => { active = false; };
        el.addEventListener('pointerup', stop);
        el.addEventListener('pointercancel', stop);
    }

    /* ========================================================================
       7. PLAYBACK LIFECYCLE & UNIVERSAL RIGHT-SIDE TRACKLIST SYNC
       ======================================================================== */
    play() {
        if (!this.audioEl.src) {
            if (window.pirateShell) window.pirateShell.openTrackGate(false);
            return;
        }
        this.ensureAudioContext();
        this.audioEl.play().then(() => {
            this.isPlaying = true;
            document.getElementById('btn-hs-pause').hidden = false;
        }).catch(() => {});
    }

    pause() {
        this.audioEl.pause();
        this.isPlaying = false;
        document.getElementById('btn-hs-pause').hidden = true;
    }

    stop() {
        this.audioEl.pause();
        try { this.audioEl.currentTime = 0; } catch (_) {}
        this.isPlaying = false;
        document.getElementById('btn-hs-pause').hidden = true;
        this.updateSeekUI(0);
        document.getElementById('hs-time-readout').textContent = '00:00';
    }

    initAudioAndShellSync() {
        const fmt = (s) => (!isFinite(s) || s < 0)
            ? '00:00'
            : `${String(Math.floor(s / 60)).padStart(2, '0')}:${String(Math.floor(s % 60)).padStart(2, '0')}`;

        this.audioEl.addEventListener('timeupdate', () => {
            const cur = this.audioEl.currentTime || 0;
            const dur = this.audioEl.duration || 0;
            document.getElementById('hs-time-readout').textContent = fmt(cur);
            if (!this.isSeeking && dur > 0) {
                this.updateSeekUI(cur / dur);
            }
        });

        this.audioEl.addEventListener('ended', () => {
            if (window.pirateShell && window.pirateShell.handleTrackEnded()) return;
            this.stop();
        });

        window.addEventListener('pirate:playlistupdated', (e) => {
            const d = e.detail || {};
            this.tracks = d.tracks || [];
            this.currentTrackIdx = typeof d.currentIndex === 'number' ? d.currentIndex : -1;
            this.renderGreenPlaylist();
        });

        window.addEventListener('pirate:trackloaded', (e) => {
            const d = e.detail || {};
            if (!d.url) return;
            this.stop();
            document.getElementById('hs-track-title').textContent = (d.title || 'AUDIO TRACK').toUpperCase();
            if (d.autoPlay) {
                this.play();
            }
        });

        window.addEventListener('pirate:trackcleared', () => {
            this.stop();
            document.getElementById('hs-track-title').textContent = 'NESSUNA TRACCIA';
        });
    }

    /* ========================================================================
       8. 60FPS CLASSIC WMP7 VISUALIZATIONS INSIDE THE ANDROID VISOR
       ======================================================================== */
    renderLoop(timestamp) {
        const t = timestamp * 0.001;
        const w = 216;
        const h = 158;
        const ctx = this.ctx;
        let bass = 0;

        if (this.isPlaying && this.analyser && !this.fileProtocolDirectAudio) {
            this.analyser.getByteFrequencyData(this.freqData);
            this.analyser.getByteTimeDomainData(this.timeData);
            for (let i = 0; i < 12; i++) bass += this.freqData[i];
            bass /= 12;
        } else if (this.isPlaying) {
            const beat = Math.pow(Math.max(0, Math.sin(t * Math.PI * 4.1)), 3);
            for (let i = 0; i < 128; i++) {
                this.freqData[i] = Math.min(255, Math.floor((95 + beat * 140) * Math.exp(-i * 0.025) + 40 * Math.sin(t * 7 + i * 0.35)));
                this.timeData[i] = Math.floor(128 + (beat * 50 + 14) * Math.sin(t * 14 + i * 0.25));
            }
            bass = 90 + beat * 130;
        } else {
            this.freqData.fill(0);
            this.timeData.fill(128);
        }

        const mode = this.visPresets[this.visIdx].id;

        if (!this.isPlaying) {
            // Subtle idle cyber-visor pulse
            ctx.fillStyle = 'rgba(7, 16, 4, 0.25)';
            ctx.fillRect(0, 0, w, h);
            const r = 24 + Math.sin(t * 2.2) * 5;
            const g = ctx.createRadialGradient(w / 2, h / 2, 2, w / 2, h / 2, r + 35);
            g.addColorStop(0, 'rgba(130, 230, 30, 0.28)');
            g.addColorStop(1, 'rgba(7, 16, 4, 0)');
            ctx.fillStyle = g;
            ctx.fillRect(0, 0, w, h);
        } else if (mode === 'ambience') {
            ctx.fillStyle = 'rgba(4, 14, 10, 0.18)';
            ctx.fillRect(0, 0, w, h);
            for (let i = 0; i < 6; i++) {
                const amp = this.freqData[i * 10] / 255;
                const cx = w / 2 + Math.cos(t * (0.9 + i * 0.25) + i * 1.3) * (46 + amp * 28);
                const cy = h / 2 + Math.sin(t * (1.1 + i * 0.2) + i) * (32 + amp * 22);
                const rad = 16 + amp * 34;
                const grad = ctx.createRadialGradient(cx, cy, 2, cx, cy, rad);
                grad.addColorStop(0, `hsla(${100 + i * 22}, 95%, 65%, 0.72)`);
                grad.addColorStop(1, 'rgba(0,0,0,0)');
                ctx.fillStyle = grad;
                ctx.beginPath();
                ctx.arc(cx, cy, rad, 0, Math.PI * 2);
                ctx.fill();
            }
        } else if (mode === 'bars') {
            ctx.fillStyle = 'rgba(5, 11, 3, 0.34)';
            ctx.fillRect(0, 0, w, h);
            const bars = 24;
            const bw = (w - 28) / bars;
            for (let i = 0; i < bars; i++) {
                const v = this.freqData[i * 2] / 255;
                const bh = v * (h - 38);
                if (bh > this.peakCaps[i]) this.peakCaps[i] = bh;
                else this.peakCaps[i] = Math.max(0, this.peakCaps[i] - 1.5);

                const x = 14 + i * bw;
                const grad = ctx.createLinearGradient(0, h - 24, 0, 14);
                grad.addColorStop(0, '#285f03');
                grad.addColorStop(0.55, '#77ce07');
                grad.addColorStop(1, '#facc15');
                ctx.fillStyle = grad;
                ctx.fillRect(x, h - 24 - bh, bw - 2, bh);

                ctx.fillStyle = '#ffffff';
                ctx.fillRect(x, h - 26 - this.peakCaps[i], bw - 2, 2);
            }
        } else if (mode === 'scope') {
            ctx.fillStyle = 'rgba(4, 12, 4, 0.26)';
            ctx.fillRect(0, 0, w, h);
            ctx.strokeStyle = '#9ef161';
            ctx.lineWidth = 2;
            ctx.beginPath();
            for (let i = 0; i < 128; i++) {
                const x = (i / 127) * w;
                const y = (this.timeData[i] / 255) * (h - 24) + 12;
                if (i === 0) ctx.moveTo(x, y);
                else ctx.lineTo(x, y);
            }
            ctx.stroke();
        } else if (mode === 'battery') {
            ctx.fillStyle = 'rgba(5, 10, 4, 0.2)';
            ctx.fillRect(0, 0, w, h);
            for (let r = 0; r < 5; r++) {
                const amp = this.freqData[r * 14] / 255;
                ctx.strokeStyle = `hsla(${85 + r * 18}, 95%, ${48 + amp * 35}%, 0.82)`;
                ctx.lineWidth = 2 + amp * 2.5;
                ctx.beginPath();
                ctx.arc(w / 2, h / 2, 12 + r * 13 + amp * 18, t * (r % 2 ? 1.5 : -1.5), t * (r % 2 ? 1.5 : -1.5) + Math.PI * 1.45);
                ctx.stroke();
            }
        } else if (mode === 'spikes') {
            ctx.fillStyle = 'rgba(5, 10, 4, 0.25)';
            ctx.fillRect(0, 0, w, h);
            const rays = 40;
            for (let i = 0; i < rays; i++) {
                const ang = (i / rays) * Math.PI * 2 + t * 0.7;
                const v = this.freqData[i * 2] / 255;
                const r1 = 16 + (bass / 255) * 10;
                const r2 = r1 + 10 + v * 52;
                ctx.strokeStyle = `hsl(${92 + v * 48}, 95%, 58%)`;
                ctx.lineWidth = 2;
                ctx.beginPath();
                ctx.moveTo(w / 2 + Math.cos(ang) * r1, h / 2 + Math.sin(ang) * r1);
                ctx.lineTo(w / 2 + Math.cos(ang) * r2, h / 2 + Math.sin(ang) * r2);
                ctx.stroke();
            }
        } else {
            // Headspace: Matrix
            ctx.fillStyle = 'rgba(4, 12, 3, 0.24)';
            ctx.fillRect(0, 0, w, h);
            const cols = 18;
            const cw = w / cols;
            ctx.font = 'bold 10px monospace';
            for (let c = 0; c < cols; c++) {
                const v = this.freqData[c * 3] / 255;
                const rows = Math.max(1, Math.floor(v * 11));
                for (let r = 0; r < rows; r++) {
                    ctx.fillStyle = r === rows - 1 ? '#ffffff' : '#77ce07';
                    const ch = String.fromCharCode(48 + ((Math.floor(t * 12) + c * 7 + r * 3) % 42));
                    ctx.fillText(ch, c * cw + 3, h - 18 - r * 11);
                }
            }
        }

        requestAnimationFrame((ts) => this.renderLoop(ts));
    }
}

document.addEventListener('DOMContentLoaded', () => {
    window.headspacePlayer = new HeadspaceWMP7Player();
});
