// ============================================
// Neon Vices - NEON CITY
// Main Game Entry Point
// ============================================

import { World, TILE, TILE_SIZE, WORLD_WIDTH, WORLD_HEIGHT } from './world.js';
import { Player, Vehicle, VEHICLE_TYPES, NPC, Police, PoliceCar } from './entities.js';
import { AudioSystem } from './audio.js';
import { MissionSystem } from './missions.js';

// ─── INPUT ─────────────────────────────────────

class InputManager {
    constructor() {
        this.keys = {};
        this.justPressed = {};
        this.mouseX = 0;
        this.mouseY = 0;

        document.addEventListener('keydown', e => {
            if (!this.keys[e.code]) this.justPressed[e.code] = true;
            this.keys[e.code] = true;
            e.preventDefault();
        });
        document.addEventListener('keyup', e => {
            this.keys[e.code] = false;
            e.preventDefault();
        });
        document.addEventListener('mousemove', e => {
            this.mouseX = e.clientX;
            this.mouseY = e.clientY;
        });
    }

    clearJustPressed() {
        this.justPressed = {};
    }
}

// ─── CAMERA ────────────────────────────────────

class Camera {
    constructor(canvas) {
        this.canvas = canvas;
        this.x = 0;
        this.y = 0;
        this.hw = canvas.width / 2;
        this.hh = canvas.height / 2;
        this.zoom = 1;
        this.shake = 0;
    }

    follow(target, lerp = 0.08) {
        this.x += (target.x - this.x) * lerp;
        this.y += (target.y - this.y) * lerp;

        // Apply shake
        if (this.shake > 0) {
            this.x += (Math.random() - 0.5) * this.shake * 10;
            this.y += (Math.random() - 0.5) * this.shake * 10;
            this.shake *= 0.9;
            if (this.shake < 0.01) this.shake = 0;
        }
    }

    resize() {
        this.hw = this.canvas.width / 2;
        this.hh = this.canvas.height / 2;
    }

    addShake(amount) {
        this.shake = Math.min(2, this.shake + amount);
    }
}

// ─── GAME ──────────────────────────────────────

class Game {
    constructor() {
        this.canvas = document.getElementById('game-canvas');
        this.ctx = this.canvas.getContext('2d');
        this.minimapCanvas = document.getElementById('minimap-canvas');
        this.minimapCtx = this.minimapCanvas.getContext('2d');

        this.state = 'loading'; // loading, menu, playing, paused
        this.input = new InputManager();
        this.audio = new AudioSystem();
        this.camera = null;
        this.world = null;
        this.player = null;
        this.vehicles = [];
        this.npcs = [];
        this.police = [];
        this.policeCars = [];
        this.missions = null;
        this.timeOfDay = 0.5; // 0-1, 0.5 = noon
        this.daySpeed = 0.003; // Speed of day/night cycle
        this.lastTime = 0;
        this.pickups = [];
        this.policeSpawnTimer = 0;
        this.sirenTimer = 0;

        this._resize();
        window.addEventListener('resize', () => this._resize());

        this._setupUI();
        this._startLoading();
    }

    _resize() {
        this.canvas.width = window.innerWidth;
        this.canvas.height = window.innerHeight;
        if (this.camera) this.camera.resize();
    }

    _setupUI() {
        // Main menu
        document.getElementById('btn-new-game').addEventListener('click', () => {
            this._startGame();
        });

        document.getElementById('btn-controls').addEventListener('click', () => {
            document.getElementById('controls-panel').style.display = 'block';
        });

        document.getElementById('btn-back').addEventListener('click', () => {
            document.getElementById('controls-panel').style.display = 'none';
        });

        // Pause menu
        document.getElementById('btn-resume').addEventListener('click', () => {
            this.state = 'playing';
            document.getElementById('pause-menu').style.display = 'none';
        });

        document.getElementById('btn-quit').addEventListener('click', () => {
            this.state = 'menu';
            document.getElementById('pause-menu').style.display = 'none';
            document.getElementById('hud').style.display = 'none';
            this.canvas.style.display = 'none';
            document.getElementById('main-menu').style.display = '';
            this.audio.stopMusic();
            this.audio.stopEngineSound();
        });
    }

    async _startLoading() {
        const loadingBar = document.getElementById('loading-bar');
        const loadingText = document.getElementById('loading-text');
        const steps = [
            'Generating Neon City...',
            'Building roads and highways...',
            'Constructing buildings...',
            'Planting vegetation...',
            'Spawning vehicles...',
            'Populating citizens...',
            'Tuning radio stations...',
            'Preparing missions...',
            'Welcome to Neon City!'
        ];

        for (let i = 0; i < steps.length; i++) {
            loadingText.textContent = steps[i];
            loadingBar.style.width = `${((i + 1) / steps.length) * 100}%`;
            await new Promise(r => setTimeout(r, 400));
        }

        await new Promise(r => setTimeout(r, 500));

        document.getElementById('loading-screen').style.display = 'none';
        document.getElementById('main-menu').style.display = '';
        this.state = 'menu';
    }

    _startGame() {
        // Initialize everything
        this.world = new World();
        this.camera = new Camera(this.canvas);

        // Player
        this.player = new Player(this.world.playerSpawn.x, this.world.playerSpawn.y);
        this.camera.x = this.player.x;
        this.camera.y = this.player.y;

        // Vehicles
        this.vehicles = [];
        const seededRandom = this._seededRandom(42);
        for (const spawn of this.world.vehicleSpawns) {
            const typeIndex = Math.floor(seededRandom() * VEHICLE_TYPES.length);
            this.vehicles.push(new Vehicle(spawn.x, spawn.y, spawn.angle, typeIndex));
        }

        // NPCs
        this.npcs = [];
        const maxNPCs = Math.min(80, this.world.spawnPoints.length);
        for (let i = 0; i < maxNPCs; i++) {
            const sp = this.world.spawnPoints[i];
            this.npcs.push(new NPC(sp.x, sp.y));
        }

        // Police (will spawn dynamically based on wanted level)
        this.police = [];
        this.policeCars = [];

        // Missions
        this.missions = new MissionSystem();

        // Money pickups scattered around
        this.pickups = [];
        for (let i = 0; i < 30; i++) {
            const sp = this.world.spawnPoints[Math.floor(seededRandom() * this.world.spawnPoints.length)];
            if (sp) {
                this.pickups.push({
                    x: sp.x + (seededRandom() - 0.5) * 100,
                    y: sp.y + (seededRandom() - 0.5) * 100,
                    amount: Math.floor(seededRandom() * 5) * 50 + 50,
                    collected: false,
                });
            }
        }

        // Audio
        this.audio.init().then(() => {
            this.audio.resume();
            this.audio.startMusic();
        });

        // UI
        document.getElementById('main-menu').style.display = 'none';
        document.getElementById('controls-panel').style.display = 'none';
        this.canvas.style.display = 'block';
        document.getElementById('hud').style.display = '';

        this.state = 'playing';
        this.lastTime = performance.now();
        this._gameLoop();
    }

    _gameLoop() {
        const now = performance.now();
        const dt = Math.min((now - this.lastTime) / 1000, 0.05); // Cap at 50ms
        this.lastTime = now;

        if (this.state === 'playing') {
            this._update(dt);
            this._render();
        }

        // Handle pause
        if (this.input.justPressed['Escape']) {
            if (this.state === 'playing') {
                this.state = 'paused';
                document.getElementById('pause-menu').style.display = '';
            } else if (this.state === 'paused') {
                this.state = 'playing';
                document.getElementById('pause-menu').style.display = 'none';
            }
        }

        this.input.clearJustPressed();
        requestAnimationFrame(() => this._gameLoop());
    }

    _update(dt) {
        // Day/night cycle
        this.timeOfDay = (this.timeOfDay + this.daySpeed * dt) % 1;

        // Player update
        this.player.update(this.input, this.world, dt);

        // Vehicle interaction
        if (this.input.justPressed['KeyE']) {
            if (this.player.inVehicle) {
                // Exit vehicle
                this.player.inVehicle.driver = null;
                this.player.inVehicle.engineRunning = false;
                this.player.inVehicle = null;
                this.player.x += 30;
                this.audio.stopEngineSound();
                this.audio.playCarEnter();
            } else {
                // Find nearest vehicle
                let nearest = null;
                let nearDist = 60;
                for (const v of this.vehicles) {
                    const dx = v.x - this.player.x;
                    const dy = v.y - this.player.y;
                    const dist = Math.sqrt(dx * dx + dy * dy);
                    if (dist < nearDist) {
                        nearDist = dist;
                        nearest = v;
                    }
                }
                if (nearest) {
                    this.player.inVehicle = nearest;
                    nearest.driver = this.player;
                    nearest.engineRunning = true;
                    this.audio.playCarEnter();
                    this.missions.showNotification(nearest.name);
                }
            }
        }

        // Update driven vehicle
        if (this.player.inVehicle) {
            this.player.inVehicle.update(this.input, this.world, dt);
            this.audio.playEngineSound(Math.abs(this.player.inVehicle.speed), this.player.inVehicle.maxSpeed);

            // Check vehicle-NPC collisions
            for (const npc of this.npcs) {
                if (!npc.alive) continue;
                const dx = npc.x - this.player.inVehicle.x;
                const dy = npc.y - this.player.inVehicle.y;
                if (Math.sqrt(dx * dx + dy * dy) < 20 && Math.abs(this.player.inVehicle.speed) > 3) {
                    npc.takeDamage(100);
                    this.player.wantedLevel = Math.min(5, this.player.wantedLevel + 1);
                    this.player.wantedTimer = 0;
                    this.camera.addShake(0.5);
                    this.audio.playCrash();
                    this.missions.registerKill();
                }
            }

            // Show speed
            const speedMPH = Math.floor(Math.abs(this.player.inVehicle.speed) * 10);
            document.getElementById('speed-display').style.display = '';
            document.getElementById('speed-value').textContent = speedMPH;
        } else {
            document.getElementById('speed-display').style.display = 'none';
        }

        // Punching
        if (this.input.justPressed['KeyF'] && !this.player.inVehicle) {
            if (this.player.punch()) {
                this.audio.playPunch();
                // Check NPC hits
                for (const npc of this.npcs) {
                    if (!npc.alive) continue;
                    const dx = npc.x - this.player.x;
                    const dy = npc.y - this.player.y;
                    const dist = Math.sqrt(dx * dx + dy * dy);
                    // Check if NPC is in front of player
                    const angle = Math.atan2(dy, dx);
                    const angleDiff = Math.abs(angle - this.player.angle);
                    if (dist < 30 && (angleDiff < 1 || angleDiff > Math.PI * 2 - 1)) {
                        npc.takeDamage(25);
                        if (!npc.alive) {
                            this.player.wantedLevel = Math.min(5, this.player.wantedLevel + 1);
                            this.player.wantedTimer = 0;
                            this.missions.registerKill();
                        }
                        this.camera.addShake(0.2);
                    }
                }
                // Check police hits
                for (const cop of this.police) {
                    if (!cop.alive) continue;
                    const dx = cop.x - this.player.x;
                    const dy = cop.y - this.player.y;
                    if (Math.sqrt(dx * dx + dy * dy) < 30) {
                        cop.takeDamage(15);
                        this.player.wantedLevel = Math.min(5, this.player.wantedLevel + 2);
                        this.player.wantedTimer = 0;
                        this.camera.addShake(0.3);
                    }
                }
            }
        }

        // Update NPCs (only nearby ones for performance)
        for (const npc of this.npcs) {
            const dx = npc.x - this.player.x;
            const dy = npc.y - this.player.y;
            if (Math.sqrt(dx * dx + dy * dy) < 800) {
                npc.update(this.world, this.player, dt);
            }
        }

        // Police spawning based on wanted level
        this.policeSpawnTimer += dt;
        if (this.player.wantedLevel > 0 && this.policeSpawnTimer > 5) {
            this.policeSpawnTimer = 0;
            const maxPolice = this.player.wantedLevel * 2;
            if (this.police.length < maxPolice) {
                // Spawn police near player but off-screen
                const angle = Math.random() * Math.PI * 2;
                const dist = 500 + Math.random() * 200;
                const px = this.player.x + Math.cos(angle) * dist;
                const py = this.player.y + Math.sin(angle) * dist;
                this.police.push(new Police(px, py));
            }
        }

        // Remove police if wanted level drops to 0
        if (this.player.wantedLevel === 0) {
            this.police = this.police.filter(p => {
                const dx = p.x - this.player.x;
                const dy = p.y - this.player.y;
                return Math.sqrt(dx * dx + dy * dy) < 400;
            });
        }

        // Update police
        for (const cop of this.police) {
            const result = cop.update(this.world, this.player, dt);
            if (result && result.attack) {
                const died = this.player.takeDamage(result.damage);
                this.camera.addShake(0.4);
                if (died) this._handlePlayerDeath();
            }
        }

        // Police siren sounds
        this.sirenTimer += dt;
        if (this.player.wantedLevel > 0 && this.police.length > 0 && this.sirenTimer > 2) {
            this.sirenTimer = 0;
            this.audio.playSiren();
        }

        // Money pickups
        for (const pickup of this.pickups) {
            if (pickup.collected) continue;
            const dx = pickup.x - this.player.x;
            const dy = pickup.y - this.player.y;
            if (Math.sqrt(dx * dx + dy * dy) < 30) {
                pickup.collected = true;
                this.player.money += pickup.amount;
                this.audio.playPickup();
                this.missions.showNotification(`+$${pickup.amount}`);
            }
        }

        // Update missions
        this.missions.update(this.player, dt);

        // Camera
        this.camera.follow(this.player, this.player.inVehicle ? 0.12 : 0.08);

        // Update HUD
        this._updateHUD();
    }

    _handlePlayerDeath() {
        this.player.health = 100;
        this.player.armor = 0;
        this.player.wantedLevel = 0;
        this.player.money = Math.max(0, this.player.money - 500);

        if (this.player.inVehicle) {
            this.player.inVehicle.driver = null;
            this.player.inVehicle = null;
            this.audio.stopEngineSound();
        }

        // Respawn at start
        this.player.x = this.world.playerSpawn.x;
        this.player.y = this.world.playerSpawn.y;
        this.police = [];

        this.missions.showNotification('WASTED\n-$500');
    }

    _updateHUD() {
        // Health
        document.getElementById('health-bar').style.width = `${this.player.health}%`;

        // Armor
        document.getElementById('armor-bar').style.width = `${this.player.armor}%`;

        // Money
        document.getElementById('money').textContent = `$${this.player.money.toLocaleString()}`;

        // Wanted stars
        const stars = document.querySelectorAll('#wanted-stars .star');
        stars.forEach((star, i) => {
            star.classList.toggle('active', i < this.player.wantedLevel);
        });

        // Mission text
        const missionTextEl = document.getElementById('mission-text');
        const missionText = this.missions.getMissionText();
        if (missionText) {
            missionTextEl.style.display = '';
            missionTextEl.textContent = missionText;
        } else {
            missionTextEl.style.display = 'none';
        }

        // Notification
        const notifEl = document.getElementById('notification');
        if (this.missions.notification) {
            notifEl.style.display = '';
            notifEl.textContent = this.missions.notification;
            // Re-trigger animation
            notifEl.style.animation = 'none';
            notifEl.offsetHeight; // Trigger reflow
            notifEl.style.animation = 'notifFade 3s ease-in-out forwards';
        } else {
            notifEl.style.display = 'none';
        }

        // Minimap
        this.world.renderMinimap(this.minimapCtx, this.player.x, this.player.y, { missionMarker: this.missions.missionMarker });
    }

    _render() {
        const ctx = this.ctx;

        // Clear with sky color based on time of day
        const skyColor = this._getSkyColor();
        ctx.fillStyle = skyColor;
        ctx.fillRect(0, 0, this.canvas.width, this.canvas.height);

        // Day/night overlay
        const nightAlpha = this._getNightOverlay();

        // Render world tiles
        this.world.renderTiles(ctx, this.camera);

        // Render buildings
        this.world.renderBuildings(ctx, this.camera);

        // Render trees
        this.world.renderTrees(ctx, this.camera);

        // Render pickups
        this._renderPickups(ctx);

        // Render NPCs
        for (const npc of this.npcs) {
            npc.render(ctx, this.camera);
        }

        // Render vehicles (not driven by player first)
        for (const v of this.vehicles) {
            if (v !== this.player.inVehicle) {
                v.render(ctx, this.camera);
            }
        }

        // Render player vehicle (on top)
        if (this.player.inVehicle) {
            this.player.inVehicle.render(ctx, this.camera);
        } else {
            // Render player on foot
            this.player.render(ctx, this.camera);
        }

        // Render police
        for (const cop of this.police) {
            cop.render(ctx, this.camera);
        }

        // Render mission markers
        this.missions.renderMarkers(ctx, this.camera);

        // Render street lights
        this.world.renderStreetLights(ctx, this.camera, this.timeOfDay);

        // Render vehicle headlights at night
        if (nightAlpha > 0.2) {
            this._renderHeadlights(ctx, nightAlpha);
        }

        // Night overlay
        if (nightAlpha > 0) {
            ctx.fillStyle = `rgba(0, 0, 20, ${nightAlpha * 0.5})`;
            ctx.fillRect(0, 0, this.canvas.width, this.canvas.height);
        }

        // Render vehicle name tooltip when near
        if (!this.player.inVehicle) {
            for (const v of this.vehicles) {
                const dx = v.x - this.player.x;
                const dy = v.y - this.player.y;
                if (Math.sqrt(dx * dx + dy * dy) < 60) {
                    const sx = v.x - this.camera.x + this.camera.hw;
                    const sy = v.y - this.camera.y + this.camera.hh - 25;
                    ctx.fillStyle = 'rgba(0,0,0,0.6)';
                    ctx.fillRect(sx - 40, sy - 10, 80, 20);
                    ctx.fillStyle = '#fff';
                    ctx.font = '12px Rajdhani';
                    ctx.textAlign = 'center';
                    ctx.fillText(`${v.name} [E]`, sx, sy + 4);
                }
            }
        }
    }

    _renderPickups(ctx) {
        for (const pickup of this.pickups) {
            if (pickup.collected) continue;
            const sx = pickup.x - this.camera.x + this.camera.hw;
            const sy = pickup.y - this.camera.y + this.camera.hh;

            if (sx < -20 || sx > this.camera.hw * 2 + 20 || sy < -20 || sy > this.camera.hh * 2 + 20) continue;

            const bob = Math.sin(Date.now() / 300 + pickup.x) * 3;

            // Glow
            ctx.fillStyle = 'rgba(68, 255, 68, 0.2)';
            ctx.beginPath();
            ctx.arc(sx, sy + bob, 12, 0, Math.PI * 2);
            ctx.fill();

            // Dollar sign
            ctx.fillStyle = '#44ff44';
            ctx.font = 'bold 14px Orbitron';
            ctx.textAlign = 'center';
            ctx.textBaseline = 'middle';
            ctx.fillText('$', sx, sy + bob);
        }
    }

    _renderHeadlights(ctx, nightIntensity) {
        if (!this.player.inVehicle) return;
        const v = this.player.inVehicle;
        const sx = v.x - this.camera.x + this.camera.hw;
        const sy = v.y - this.camera.y + this.camera.hh;

        // Headlight beams
        const beamLen = 150;
        const beamWidth = 40;
        const headAngle = v.angle;

        ctx.save();
        ctx.translate(sx, sy);
        ctx.rotate(headAngle);

        const gradient = ctx.createRadialGradient(v.width / 2, 0, 5, v.width / 2 + beamLen, 0, beamWidth);
        gradient.addColorStop(0, `rgba(255, 255, 200, ${0.15 * nightIntensity})`);
        gradient.addColorStop(1, 'rgba(255, 255, 200, 0)');

        ctx.fillStyle = gradient;
        ctx.beginPath();
        ctx.moveTo(v.width / 2, -beamWidth / 4);
        ctx.lineTo(v.width / 2 + beamLen, -beamWidth);
        ctx.lineTo(v.width / 2 + beamLen, beamWidth);
        ctx.lineTo(v.width / 2, beamWidth / 4);
        ctx.closePath();
        ctx.fill();

        ctx.restore();
    }

    _getSkyColor() {
        const t = this.timeOfDay;
        if (t < 0.25) {
            // Night to dawn
            const p = t / 0.25;
            return this._lerpColor('#0a0a2e', '#ff6644', p);
        } else if (t < 0.5) {
            // Dawn to noon
            const p = (t - 0.25) / 0.25;
            return this._lerpColor('#ff6644', '#87ceeb', p);
        } else if (t < 0.75) {
            // Noon to dusk
            const p = (t - 0.5) / 0.25;
            return this._lerpColor('#87ceeb', '#ff4422', p);
        } else {
            // Dusk to night
            const p = (t - 0.75) / 0.25;
            return this._lerpColor('#ff4422', '#0a0a2e', p);
        }
    }

    _getNightOverlay() {
        const t = this.timeOfDay;
        if (t < 0.2) return 1 - t / 0.2;
        if (t < 0.3) return 0;
        if (t < 0.7) return 0;
        if (t < 0.8) return (t - 0.7) / 0.1;
        return 1;
    }

    _lerpColor(a, b, t) {
        const ah = parseInt(a.replace('#', ''), 16);
        const bh = parseInt(b.replace('#', ''), 16);
        const ar = ah >> 16, ag = (ah >> 8) & 0xFF, ab = ah & 0xFF;
        const br = bh >> 16, bg = (bh >> 8) & 0xFF, bb = bh & 0xFF;
        const r = Math.round(ar + (br - ar) * t);
        const g = Math.round(ag + (bg - ag) * t);
        const blue = Math.round(ab + (bb - ab) * t);
        return `#${(1 << 24 | r << 16 | g << 8 | blue).toString(16).slice(1)}`;
    }

    _seededRandom(seed) {
        let s = seed;
        return () => {
            s = (s * 16807 + 0) % 2147483647;
            return (s - 1) / 2147483646;
        };
    }
}

// ─── BOOT ──────────────────────────────────────

window.addEventListener('DOMContentLoaded', () => {
    new Game();
});
