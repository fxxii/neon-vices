// ============================================
// Neon Vices - Procedural Audio System
// Web Audio API - Music + SFX
// ============================================

class AudioSystem {
    constructor() {
        this.ctx = null;
        this.masterGain = null;
        this.musicGain = null;
        this.sfxGain = null;
        this.initialized = false;
        this.musicPlaying = false;
        this.currentBeat = 0;
        this.bpm = 110;
        this.beatInterval = 60 / this.bpm;
        this.lastBeatTime = 0;
        this.musicNodes = [];
        this.bassLine = [0, 0, 3, 3, 5, 5, 7, 7, 5, 5, 3, 3, 0, 0, -2, -2];
        this.chordProg = [
            [0, 4, 7],    // Am
            [5, 9, 12],   // Dm  
            [3, 7, 10],   // C
            [8, 12, 15],  // F
        ];
        this.currentChord = 0;
        this.musicTimerId = null;
    }

    async init() {
        if (this.initialized) return;
        try {
            this.ctx = new (window.AudioContext || window.webkitAudioContext)();
            this.masterGain = this.ctx.createGain();
            this.masterGain.gain.value = 0.5;
            this.masterGain.connect(this.ctx.destination);

            this.musicGain = this.ctx.createGain();
            this.musicGain.gain.value = 0.3;
            this.musicGain.connect(this.masterGain);

            this.sfxGain = this.ctx.createGain();
            this.sfxGain.gain.value = 0.6;
            this.sfxGain.connect(this.masterGain);

            this.initialized = true;
        } catch (e) {
            console.warn('Audio init failed:', e);
        }
    }

    resume() {
        if (this.ctx && this.ctx.state === 'suspended') {
            this.ctx.resume();
        }
    }

    // ─── MUSIC ──────────────────────────────

    startMusic() {
        if (!this.initialized || this.musicPlaying) return;
        this.musicPlaying = true;
        this.lastBeatTime = this.ctx.currentTime;
        this._scheduleMusicLoop();
    }

    stopMusic() {
        this.musicPlaying = false;
        if (this.musicTimerId) {
            clearTimeout(this.musicTimerId);
            this.musicTimerId = null;
        }
    }

    _scheduleMusicLoop() {
        if (!this.musicPlaying) return;

        const now = this.ctx.currentTime;
        const beatDuration = this.beatInterval;

        // Schedule next 4 beats ahead
        for (let i = 0; i < 4; i++) {
            const time = now + i * beatDuration;

            // Bass
            this._playBass(time, beatDuration);

            // Hi-hat on every beat
            this._playHiHat(time);

            // Kick on beats 0 and 2
            if ((this.currentBeat + i) % 4 === 0 || (this.currentBeat + i) % 4 === 2) {
                this._playKick(time);
            }

            // Snare on beats 1 and 3
            if ((this.currentBeat + i) % 4 === 1 || (this.currentBeat + i) % 4 === 3) {
                this._playSnare(time);
            }

            // Chord pad every 4 beats
            if ((this.currentBeat + i) % 8 === 0) {
                this._playChordPad(time, beatDuration * 8);
            }

            // Synth lead melody every 2 beats
            if ((this.currentBeat + i) % 2 === 0) {
                this._playMelody(time, beatDuration * 1.5);
            }
        }

        this.currentBeat += 4;
        if (this.currentBeat >= 64) {
            this.currentBeat = 0;
            this.currentChord = (this.currentChord + 1) % this.chordProg.length;
        }

        // Schedule next batch
        this.musicTimerId = setTimeout(() => this._scheduleMusicLoop(), beatDuration * 4 * 1000 * 0.8);
    }

    _noteToFreq(note) {
        // A = 69 = 440Hz, note relative to A3 (57)
        return 440 * Math.pow(2, (note + 57 - 69) / 12);
    }

    _playBass(time, duration) {
        if (!this.ctx) return;
        const osc = this.ctx.createOscillator();
        const gain = this.ctx.createGain();
        const filter = this.ctx.createBiquadFilter();

        const noteIndex = this.currentBeat % this.bassLine.length;
        const baseNote = this.bassLine[noteIndex];
        const chordRoot = this.chordProg[this.currentChord][0];

        osc.type = 'sawtooth';
        osc.frequency.setValueAtTime(this._noteToFreq(baseNote + chordRoot - 12), time);

        filter.type = 'lowpass';
        filter.frequency.setValueAtTime(200, time);
        filter.Q.value = 5;

        gain.gain.setValueAtTime(0.15, time);
        gain.gain.exponentialRampToValueAtTime(0.001, time + duration * 0.9);

        osc.connect(filter);
        filter.connect(gain);
        gain.connect(this.musicGain);

        osc.start(time);
        osc.stop(time + duration);
    }

    _playKick(time) {
        if (!this.ctx) return;
        const osc = this.ctx.createOscillator();
        const gain = this.ctx.createGain();

        osc.type = 'sine';
        osc.frequency.setValueAtTime(150, time);
        osc.frequency.exponentialRampToValueAtTime(30, time + 0.15);

        gain.gain.setValueAtTime(0.6, time);
        gain.gain.exponentialRampToValueAtTime(0.001, time + 0.2);

        osc.connect(gain);
        gain.connect(this.musicGain);

        osc.start(time);
        osc.stop(time + 0.2);
    }

    _playSnare(time) {
        if (!this.ctx) return;
        // Noise-based snare
        const bufferSize = this.ctx.sampleRate * 0.1;
        const buffer = this.ctx.createBuffer(1, bufferSize, this.ctx.sampleRate);
        const data = buffer.getChannelData(0);
        for (let i = 0; i < bufferSize; i++) {
            data[i] = Math.random() * 2 - 1;
        }

        const noise = this.ctx.createBufferSource();
        noise.buffer = buffer;

        const filter = this.ctx.createBiquadFilter();
        filter.type = 'highpass';
        filter.frequency.value = 3000;

        const gain = this.ctx.createGain();
        gain.gain.setValueAtTime(0.2, time);
        gain.gain.exponentialRampToValueAtTime(0.001, time + 0.1);

        noise.connect(filter);
        filter.connect(gain);
        gain.connect(this.musicGain);

        noise.start(time);
        noise.stop(time + 0.1);

        // Add tonal body
        const osc = this.ctx.createOscillator();
        const oscGain = this.ctx.createGain();
        osc.type = 'triangle';
        osc.frequency.setValueAtTime(200, time);
        osc.frequency.exponentialRampToValueAtTime(50, time + 0.05);
        oscGain.gain.setValueAtTime(0.15, time);
        oscGain.gain.exponentialRampToValueAtTime(0.001, time + 0.08);
        osc.connect(oscGain);
        oscGain.connect(this.musicGain);
        osc.start(time);
        osc.stop(time + 0.08);
    }

    _playHiHat(time) {
        if (!this.ctx) return;
        const bufferSize = this.ctx.sampleRate * 0.03;
        const buffer = this.ctx.createBuffer(1, bufferSize, this.ctx.sampleRate);
        const data = buffer.getChannelData(0);
        for (let i = 0; i < bufferSize; i++) {
            data[i] = Math.random() * 2 - 1;
        }

        const noise = this.ctx.createBufferSource();
        noise.buffer = buffer;

        const filter = this.ctx.createBiquadFilter();
        filter.type = 'highpass';
        filter.frequency.value = 8000;

        const gain = this.ctx.createGain();
        gain.gain.setValueAtTime(0.06, time);
        gain.gain.exponentialRampToValueAtTime(0.001, time + 0.03);

        noise.connect(filter);
        filter.connect(gain);
        gain.connect(this.musicGain);

        noise.start(time);
        noise.stop(time + 0.03);
    }

    _playChordPad(time, duration) {
        if (!this.ctx) return;
        const chord = this.chordProg[this.currentChord];

        for (const note of chord) {
            const osc = this.ctx.createOscillator();
            const gain = this.ctx.createGain();
            const filter = this.ctx.createBiquadFilter();

            osc.type = 'sawtooth';
            osc.frequency.setValueAtTime(this._noteToFreq(note), time);

            filter.type = 'lowpass';
            filter.frequency.setValueAtTime(800, time);
            filter.frequency.linearRampToValueAtTime(400, time + duration);

            gain.gain.setValueAtTime(0, time);
            gain.gain.linearRampToValueAtTime(0.04, time + 0.3);
            gain.gain.setValueAtTime(0.04, time + duration - 0.5);
            gain.gain.linearRampToValueAtTime(0.001, time + duration);

            osc.connect(filter);
            filter.connect(gain);
            gain.connect(this.musicGain);

            osc.start(time);
            osc.stop(time + duration);
        }
    }

    _playMelody(time, duration) {
        if (!this.ctx) return;
        const chord = this.chordProg[this.currentChord];
        const melodyNotes = [...chord, chord[0] + 12, chord[1] + 12, chord[2] + 7];
        const note = melodyNotes[Math.floor(Math.random() * melodyNotes.length)];

        const osc = this.ctx.createOscillator();
        const gain = this.ctx.createGain();
        const filter = this.ctx.createBiquadFilter();

        osc.type = 'square';
        osc.frequency.setValueAtTime(this._noteToFreq(note + 12), time);

        filter.type = 'lowpass';
        filter.frequency.setValueAtTime(2000, time);
        filter.frequency.exponentialRampToValueAtTime(500, time + duration);

        gain.gain.setValueAtTime(0, time);
        gain.gain.linearRampToValueAtTime(0.03, time + 0.05);
        gain.gain.exponentialRampToValueAtTime(0.001, time + duration);

        osc.connect(filter);
        filter.connect(gain);
        gain.connect(this.musicGain);

        osc.start(time);
        osc.stop(time + duration);
    }

    // ─── SOUND EFFECTS ─────────────────────

    playEngineSound(speed, maxSpeed) {
        if (!this.initialized || !this.ctx) return;
        // Engine sound is continuous, managed via frequency
        if (!this._engineOsc) {
            this._engineOsc = this.ctx.createOscillator();
            this._engineGain = this.ctx.createGain();
            this._engineFilter = this.ctx.createBiquadFilter();

            this._engineOsc.type = 'sawtooth';
            this._engineFilter.type = 'lowpass';
            this._engineFilter.frequency.value = 300;
            this._engineFilter.Q.value = 2;
            this._engineGain.gain.value = 0;

            this._engineOsc.connect(this._engineFilter);
            this._engineFilter.connect(this._engineGain);
            this._engineGain.connect(this.sfxGain);
            this._engineOsc.start();
        }

        const ratio = Math.abs(speed) / maxSpeed;
        this._engineOsc.frequency.setTargetAtTime(40 + ratio * 120, this.ctx.currentTime, 0.1);
        this._engineFilter.frequency.setTargetAtTime(200 + ratio * 600, this.ctx.currentTime, 0.1);
        this._engineGain.gain.setTargetAtTime(ratio * 0.08, this.ctx.currentTime, 0.1);
    }

    stopEngineSound() {
        if (this._engineOsc) {
            this._engineGain.gain.setTargetAtTime(0, this.ctx.currentTime, 0.1);
        }
    }

    playHorn() {
        if (!this.initialized) return;
        const osc = this.ctx.createOscillator();
        const gain = this.ctx.createGain();
        osc.type = 'square';
        osc.frequency.value = 340;
        gain.gain.setValueAtTime(0.1, this.ctx.currentTime);
        gain.gain.exponentialRampToValueAtTime(0.001, this.ctx.currentTime + 0.5);
        osc.connect(gain);
        gain.connect(this.sfxGain);
        osc.start();
        osc.stop(this.ctx.currentTime + 0.5);
    }

    playPunch() {
        if (!this.initialized) return;
        const bufferSize = this.ctx.sampleRate * 0.15;
        const buffer = this.ctx.createBuffer(1, bufferSize, this.ctx.sampleRate);
        const data = buffer.getChannelData(0);
        for (let i = 0; i < bufferSize; i++) {
            data[i] = (Math.random() * 2 - 1) * Math.exp(-i / (this.ctx.sampleRate * 0.03));
        }
        const source = this.ctx.createBufferSource();
        source.buffer = buffer;
        const gain = this.ctx.createGain();
        const filter = this.ctx.createBiquadFilter();
        filter.type = 'lowpass';
        filter.frequency.value = 500;
        gain.gain.setValueAtTime(0.3, this.ctx.currentTime);
        gain.gain.exponentialRampToValueAtTime(0.001, this.ctx.currentTime + 0.15);
        source.connect(filter);
        filter.connect(gain);
        gain.connect(this.sfxGain);
        source.start();
    }

    playCrash() {
        if (!this.initialized) return;
        const bufferSize = this.ctx.sampleRate * 0.3;
        const buffer = this.ctx.createBuffer(1, bufferSize, this.ctx.sampleRate);
        const data = buffer.getChannelData(0);
        for (let i = 0; i < bufferSize; i++) {
            data[i] = (Math.random() * 2 - 1) * Math.exp(-i / (this.ctx.sampleRate * 0.08));
        }
        const source = this.ctx.createBufferSource();
        source.buffer = buffer;
        const gain = this.ctx.createGain();
        gain.gain.setValueAtTime(0.4, this.ctx.currentTime);
        gain.gain.exponentialRampToValueAtTime(0.001, this.ctx.currentTime + 0.3);
        source.connect(gain);
        gain.connect(this.sfxGain);
        source.start();
    }

    playPickup() {
        if (!this.initialized) return;
        const osc = this.ctx.createOscillator();
        const gain = this.ctx.createGain();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(523, this.ctx.currentTime);
        osc.frequency.setValueAtTime(659, this.ctx.currentTime + 0.1);
        osc.frequency.setValueAtTime(784, this.ctx.currentTime + 0.2);
        gain.gain.setValueAtTime(0.15, this.ctx.currentTime);
        gain.gain.exponentialRampToValueAtTime(0.001, this.ctx.currentTime + 0.3);
        osc.connect(gain);
        gain.connect(this.sfxGain);
        osc.start();
        osc.stop(this.ctx.currentTime + 0.3);
    }

    playSiren() {
        if (!this.initialized) return;
        const osc = this.ctx.createOscillator();
        const gain = this.ctx.createGain();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(800, this.ctx.currentTime);
        osc.frequency.linearRampToValueAtTime(1200, this.ctx.currentTime + 0.3);
        osc.frequency.linearRampToValueAtTime(800, this.ctx.currentTime + 0.6);
        gain.gain.setValueAtTime(0.05, this.ctx.currentTime);
        gain.gain.exponentialRampToValueAtTime(0.001, this.ctx.currentTime + 0.6);
        osc.connect(gain);
        gain.connect(this.sfxGain);
        osc.start();
        osc.stop(this.ctx.currentTime + 0.6);
    }

    playMissionComplete() {
        if (!this.initialized) return;
        const notes = [523, 659, 784, 1047];
        notes.forEach((freq, i) => {
            const osc = this.ctx.createOscillator();
            const gain = this.ctx.createGain();
            osc.type = 'sine';
            osc.frequency.value = freq;
            gain.gain.setValueAtTime(0, this.ctx.currentTime + i * 0.15);
            gain.gain.linearRampToValueAtTime(0.15, this.ctx.currentTime + i * 0.15 + 0.05);
            gain.gain.exponentialRampToValueAtTime(0.001, this.ctx.currentTime + i * 0.15 + 0.4);
            osc.connect(gain);
            gain.connect(this.sfxGain);
            osc.start(this.ctx.currentTime + i * 0.15);
            osc.stop(this.ctx.currentTime + i * 0.15 + 0.4);
        });
    }

    playCarEnter() {
        if (!this.initialized) return;
        const osc = this.ctx.createOscillator();
        const gain = this.ctx.createGain();
        osc.type = 'sine';
        osc.frequency.value = 200;
        gain.gain.setValueAtTime(0.08, this.ctx.currentTime);
        gain.gain.exponentialRampToValueAtTime(0.001, this.ctx.currentTime + 0.15);
        osc.connect(gain);
        gain.connect(this.sfxGain);
        osc.start();
        osc.stop(this.ctx.currentTime + 0.15);
    }
}

export { AudioSystem };
