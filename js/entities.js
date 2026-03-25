// ============================================
// Neon Vices - Entities
// Player, Vehicles, NPCs, Police
// ============================================

import { TILE, TILE_SIZE, WORLD_WIDTH, WORLD_HEIGHT } from './world.js';

// ─── PLAYER ────────────────────────────────────

class Player {
    constructor(x, y) {
        this.x = x;
        this.y = y;
        this.vx = 0;
        this.vy = 0;
        this.angle = 0;
        this.speed = 0;
        this.maxSpeed = 3;
        this.sprintSpeed = 5;
        this.health = 100;
        this.maxHealth = 100;
        this.armor = 0;
        this.money = 500;
        this.wantedLevel = 0;
        this.wantedTimer = 0;
        this.inVehicle = null;
        this.width = 16;
        this.height = 16;
        this.punchCooldown = 0;
        this.isPunching = false;
        this.punchTimer = 0;
        this.skinColor = '#e8b87a';
        this.shirtColor = '#33aaff';
        this.pantsColor = '#2244aa';
    }

    update(input, world, dt) {
        if (this.punchCooldown > 0) this.punchCooldown -= dt;
        if (this.punchTimer > 0) {
            this.punchTimer -= dt;
            if (this.punchTimer <= 0) this.isPunching = false;
        }

        // Decrease wanted level over time
        if (this.wantedLevel > 0) {
            this.wantedTimer += dt;
            if (this.wantedTimer > 30) {
                this.wantedLevel = Math.max(0, this.wantedLevel - 1);
                this.wantedTimer = 0;
            }
        }

        if (this.inVehicle) {
            this.x = this.inVehicle.x;
            this.y = this.inVehicle.y;
            this.angle = this.inVehicle.angle;
            return;
        }

        const sprint = input.keys['ShiftLeft'] || input.keys['ShiftRight'];
        const maxSpd = sprint ? this.sprintSpeed : this.maxSpeed;

        let ax = 0, ay = 0;
        if (input.keys['KeyW'] || input.keys['ArrowUp']) ay = -1;
        if (input.keys['KeyS'] || input.keys['ArrowDown']) ay = 1;
        if (input.keys['KeyA'] || input.keys['ArrowLeft']) ax = -1;
        if (input.keys['KeyD'] || input.keys['ArrowRight']) ax = 1;

        if (ax !== 0 || ay !== 0) {
            const len = Math.sqrt(ax * ax + ay * ay);
            ax /= len;
            ay /= len;
            this.angle = Math.atan2(ay, ax);
        }

        this.vx = ax * maxSpd;
        this.vy = ay * maxSpd;

        const newX = this.x + this.vx;
        const newY = this.y + this.vy;

        // Collision with world
        if (world.isWalkable(newX, this.y)) this.x = newX;
        if (world.isWalkable(this.x, newY)) this.y = newY;

        // Clamp to world
        this.x = Math.max(8, Math.min(WORLD_WIDTH - 8, this.x));
        this.y = Math.max(8, Math.min(WORLD_HEIGHT - 8, this.y));

        this.speed = Math.sqrt(this.vx * this.vx + this.vy * this.vy);
    }

    punch() {
        if (this.punchCooldown <= 0 && !this.inVehicle) {
            this.isPunching = true;
            this.punchTimer = 0.2;
            this.punchCooldown = 0.4;
            return true;
        }
        return false;
    }

    takeDamage(amount) {
        if (this.armor > 0) {
            const absorbed = Math.min(this.armor, amount * 0.7);
            this.armor -= absorbed;
            amount -= absorbed;
        }
        this.health = Math.max(0, this.health - amount);
        return this.health <= 0;
    }

    render(ctx, camera) {
        const sx = this.x - camera.x + camera.hw;
        const sy = this.y - camera.y + camera.hh;

        ctx.save();
        ctx.translate(sx, sy);
        ctx.rotate(this.angle + Math.PI / 2);

        // Shadow
        ctx.fillStyle = 'rgba(0,0,0,0.3)';
        ctx.beginPath();
        ctx.ellipse(2, 2, 10, 8, 0, 0, Math.PI * 2);
        ctx.fill();

        // Body (torso)
        ctx.fillStyle = this.shirtColor;
        ctx.fillRect(-6, -4, 12, 10);

        // Legs
        ctx.fillStyle = this.pantsColor;
        ctx.fillRect(-5, 6, 4, 6);
        ctx.fillRect(1, 6, 4, 6);

        // Head
        ctx.fillStyle = this.skinColor;
        ctx.beginPath();
        ctx.arc(0, -7, 5, 0, Math.PI * 2);
        ctx.fill();

        // Hair
        ctx.fillStyle = '#2a1a0a';
        ctx.beginPath();
        ctx.arc(0, -9, 4, Math.PI, Math.PI * 2);
        ctx.fill();

        // Arms
        ctx.fillStyle = this.skinColor;
        if (this.isPunching) {
            // Punching arm extended
            ctx.fillRect(-10, -2, 5, 3);
            ctx.fillRect(-15, -3, 6, 5);
            ctx.fillRect(6, 0, 5, 3);
        } else {
            ctx.fillRect(-9, 0, 4, 3);
            ctx.fillRect(6, 0, 4, 3);
        }

        ctx.restore();
    }
}

// ─── VEHICLES ──────────────────────────────────

const VEHICLE_TYPES = [
    { name: 'Infernus', color: '#ff2222', w: 48, h: 24, maxSpeed: 10, accel: 0.08, handling: 0.04, braking: 0.06 },
    { name: 'Cheetah', color: '#ffcc00', w: 46, h: 22, maxSpeed: 11, accel: 0.09, handling: 0.045, braking: 0.07 },
    { name: 'Banshee', color: '#2266ff', w: 44, h: 22, maxSpeed: 9.5, accel: 0.07, handling: 0.05, braking: 0.06 },
    { name: 'Sentinel', color: '#888888', w: 50, h: 24, maxSpeed: 7, accel: 0.05, handling: 0.035, braking: 0.05 },
    { name: 'Admiral', color: '#1a1a2e', w: 52, h: 26, maxSpeed: 6.5, accel: 0.04, handling: 0.03, braking: 0.04 },
    { name: 'Taxi', color: '#ffdd00', w: 50, h: 24, maxSpeed: 7.5, accel: 0.05, handling: 0.035, braking: 0.05 },
    { name: 'Patriot', color: '#336633', w: 56, h: 28, maxSpeed: 6, accel: 0.04, handling: 0.025, braking: 0.04 },
    { name: 'Comet', color: '#cc33ff', w: 42, h: 20, maxSpeed: 10.5, accel: 0.085, handling: 0.048, braking: 0.065 },
];

class Vehicle {
    constructor(x, y, angle, typeIndex) {
        const type = VEHICLE_TYPES[typeIndex || 0];
        this.x = x;
        this.y = y;
        this.angle = angle || 0;
        this.speed = 0;
        this.type = type;
        this.maxSpeed = type.maxSpeed;
        this.accel = type.accel;
        this.handling = type.handling;
        this.braking = type.braking;
        this.width = type.w;
        this.height = type.h;
        this.color = type.color;
        this.name = type.name;
        this.health = 100;
        this.driver = null;
        this.engineRunning = false;
        this.wheelAngle = 0;
        this.skidding = false;
        this.nitro = false;
        // Slight color variation
        this.accentColor = this._shiftColor(type.color, 40);
        this.darkColor = this._shiftColor(type.color, -40);
    }

    update(input, world, dt) {
        if (!this.driver) return;

        const gas = input.keys['KeyW'] || input.keys['ArrowUp'];
        const brake = input.keys['KeyS'] || input.keys['ArrowDown'];
        const left = input.keys['KeyA'] || input.keys['ArrowLeft'];
        const right = input.keys['KeyD'] || input.keys['ArrowRight'];
        const handbrake = input.keys['Space'];
        this.nitro = input.keys['ShiftLeft'] || input.keys['ShiftRight'];

        // Acceleration
        if (gas) {
            const maxSpd = this.nitro ? this.maxSpeed * 1.4 : this.maxSpeed;
            this.speed = Math.min(maxSpd, this.speed + this.accel * (this.nitro ? 2 : 1));
            this.engineRunning = true;
        } else if (brake) {
            this.speed -= this.braking;
            if (this.speed < -this.maxSpeed * 0.3) this.speed = -this.maxSpeed * 0.3;
        } else {
            // Friction
            this.speed *= 0.98;
            if (Math.abs(this.speed) < 0.05) this.speed = 0;
        }

        // Steering
        if (Math.abs(this.speed) > 0.1) {
            const steerFactor = this.handling * (1 - Math.abs(this.speed) / (this.maxSpeed * 1.5) * 0.3);
            if (left) {
                this.angle -= steerFactor * Math.sign(this.speed);
                this.wheelAngle = Math.max(-0.5, this.wheelAngle - 0.1);
            } else if (right) {
                this.angle += steerFactor * Math.sign(this.speed);
                this.wheelAngle = Math.min(0.5, this.wheelAngle + 0.1);
            } else {
                this.wheelAngle *= 0.8;
            }
        }

        // Handbrake
        this.skidding = false;
        if (handbrake && Math.abs(this.speed) > 2) {
            this.speed *= 0.95;
            this.skidding = true;
        }

        // Move
        const newX = this.x + Math.cos(this.angle) * this.speed;
        const newY = this.y + Math.sin(this.angle) * this.speed;

        if (world.isDrivable(newX, newY)) {
            this.x = newX;
            this.y = newY;
        } else {
            // Crash into wall
            this.speed *= -0.3;
            this.health -= Math.abs(this.speed) * 2;
        }

        // Clamp
        this.x = Math.max(30, Math.min(WORLD_WIDTH - 30, this.x));
        this.y = Math.max(30, Math.min(WORLD_HEIGHT - 30, this.y));
    }

    render(ctx, camera) {
        const sx = this.x - camera.x + camera.hw;
        const sy = this.y - camera.y + camera.hh;

        if (sx < -100 || sx > camera.hw * 2 + 100 || sy < -100 || sy > camera.hh * 2 + 100) return;

        ctx.save();
        ctx.translate(sx, sy);
        ctx.rotate(this.angle);

        // Shadow
        ctx.fillStyle = 'rgba(0,0,0,0.25)';
        ctx.fillRect(-this.width / 2 + 3, -this.height / 2 + 3, this.width, this.height);

        // Car body
        ctx.fillStyle = this.color;
        ctx.beginPath();
        ctx.roundRect(-this.width / 2, -this.height / 2, this.width, this.height, 4);
        ctx.fill();

        // Roof / windshield area
        ctx.fillStyle = 'rgba(100, 180, 255, 0.3)';
        ctx.fillRect(-this.width / 6, -this.height / 2 + 3, this.width / 3, this.height - 6);

        // Windshield
        ctx.fillStyle = 'rgba(150, 220, 255, 0.5)';
        ctx.fillRect(this.width / 4 - 4, -this.height / 2 + 4, 8, this.height - 8);

        // Rear window
        ctx.fillRect(-this.width / 4 - 2, -this.height / 2 + 4, 6, this.height - 8);

        // Headlights
        ctx.fillStyle = '#ffffcc';
        ctx.fillRect(this.width / 2 - 3, -this.height / 2 + 2, 3, 4);
        ctx.fillRect(this.width / 2 - 3, this.height / 2 - 6, 3, 4);

        // Taillights
        ctx.fillStyle = '#ff3333';
        ctx.fillRect(-this.width / 2, -this.height / 2 + 2, 3, 4);
        ctx.fillRect(-this.width / 2, this.height / 2 - 6, 3, 4);

        // Nitro flame
        if (this.nitro && this.speed > 2) {
            const flameLen = 8 + Math.random() * 8;
            ctx.fillStyle = '#ff6600';
            ctx.beginPath();
            ctx.moveTo(-this.width / 2, -3);
            ctx.lineTo(-this.width / 2 - flameLen, 0);
            ctx.lineTo(-this.width / 2, 3);
            ctx.fill();
            ctx.fillStyle = '#ffcc00';
            ctx.beginPath();
            ctx.moveTo(-this.width / 2, -2);
            ctx.lineTo(-this.width / 2 - flameLen * 0.6, 0);
            ctx.lineTo(-this.width / 2, 2);
            ctx.fill();
        }

        // Skid marks
        if (this.skidding) {
            ctx.fillStyle = 'rgba(30,30,30,0.6)';
            ctx.fillRect(-this.width / 2 - 5, -this.height / 2, 3, 2);
            ctx.fillRect(-this.width / 2 - 5, this.height / 2 - 2, 3, 2);
        }

        ctx.restore();

        // Vehicle name when player is near
        if (this.driver) {
            ctx.fillStyle = 'rgba(255,255,255,0.7)';
            ctx.font = '10px Rajdhani';
            ctx.textAlign = 'center';
        }
    }

    _shiftColor(hex, amount) {
        const num = parseInt(hex.replace('#', ''), 16);
        const R = Math.max(0, Math.min(255, (num >> 16) + amount));
        const G = Math.max(0, Math.min(255, ((num >> 8) & 0xFF) + amount));
        const B = Math.max(0, Math.min(255, (num & 0xFF) + amount));
        return `#${(1 << 24 | R << 16 | G << 8 | B).toString(16).slice(1)}`;
    }
}

// ─── NPC ───────────────────────────────────────

const NPC_COLORS = [
    { skin: '#e8b87a', shirt: '#ff4444', pants: '#333366' },
    { skin: '#c68e5a', shirt: '#44dd44', pants: '#444444' },
    { skin: '#f0c896', shirt: '#4444ff', pants: '#663333' },
    { skin: '#d4a574', shirt: '#ff8800', pants: '#2a2a4a' },
    { skin: '#8d5524', shirt: '#ffff44', pants: '#222222' },
    { skin: '#e8c39e', shirt: '#dd44dd', pants: '#334433' },
    { skin: '#c68642', shirt: '#ffffff', pants: '#1a1a3a' },
    { skin: '#f1c27d', shirt: '#44dddd', pants: '#3a3a3a' },
];

class NPC {
    constructor(x, y) {
        this.x = x;
        this.y = y;
        this.vx = 0;
        this.vy = 0;
        this.angle = Math.random() * Math.PI * 2;
        this.speed = 0.5 + Math.random() * 1;
        this.health = 50;
        this.alive = true;
        this.state = 'walking'; // walking, fleeing, idle
        this.stateTimer = Math.random() * 5;
        this.width = 14;
        this.height = 14;

        const colorScheme = NPC_COLORS[Math.floor(Math.random() * NPC_COLORS.length)];
        this.skinColor = colorScheme.skin;
        this.shirtColor = colorScheme.shirt;
        this.pantsColor = colorScheme.pants;

        this.walkFrame = 0;
    }

    update(world, player, dt) {
        if (!this.alive) return;

        this.stateTimer -= dt;
        this.walkFrame += dt * 8;

        // Check if player is aggressive nearby
        const dx = player.x - this.x;
        const dy = player.y - this.y;
        const dist = Math.sqrt(dx * dx + dy * dy);

        if (player.isPunching && dist < 30) {
            this.state = 'fleeing';
            this.stateTimer = 5;
        }

        if (player.wantedLevel >= 2 && dist < 200) {
            this.state = 'fleeing';
            this.stateTimer = 3;
        }

        switch (this.state) {
            case 'walking':
                if (this.stateTimer <= 0) {
                    // Change direction or go idle
                    if (Math.random() < 0.3) {
                        this.state = 'idle';
                        this.stateTimer = 2 + Math.random() * 3;
                    } else {
                        this.angle = Math.random() * Math.PI * 2;
                        this.stateTimer = 2 + Math.random() * 5;
                    }
                }
                this.vx = Math.cos(this.angle) * this.speed;
                this.vy = Math.sin(this.angle) * this.speed;
                break;

            case 'idle':
                this.vx = 0;
                this.vy = 0;
                if (this.stateTimer <= 0) {
                    this.state = 'walking';
                    this.angle = Math.random() * Math.PI * 2;
                    this.stateTimer = 2 + Math.random() * 5;
                }
                break;

            case 'fleeing':
                const fleeAngle = Math.atan2(-dy, -dx);
                this.angle = fleeAngle;
                this.vx = Math.cos(this.angle) * this.speed * 2.5;
                this.vy = Math.sin(this.angle) * this.speed * 2.5;
                if (this.stateTimer <= 0 || dist > 300) {
                    this.state = 'walking';
                    this.stateTimer = 3;
                }
                break;
        }

        const newX = this.x + this.vx;
        const newY = this.y + this.vy;

        if (world.isWalkable(newX, newY)) {
            this.x = newX;
            this.y = newY;
        } else {
            this.angle = Math.random() * Math.PI * 2;
        }

        // Keep in bounds
        this.x = Math.max(10, Math.min(WORLD_WIDTH - 10, this.x));
        this.y = Math.max(10, Math.min(WORLD_HEIGHT - 10, this.y));
    }

    takeDamage(amount) {
        this.health -= amount;
        if (this.health <= 0) {
            this.alive = false;
        }
    }

    render(ctx, camera) {
        if (!this.alive) return;

        const sx = this.x - camera.x + camera.hw;
        const sy = this.y - camera.y + camera.hh;

        if (sx < -30 || sx > camera.hw * 2 + 30 || sy < -30 || sy > camera.hh * 2 + 30) return;

        ctx.save();
        ctx.translate(sx, sy);
        ctx.rotate(this.angle + Math.PI / 2);

        // Shadow
        ctx.fillStyle = 'rgba(0,0,0,0.2)';
        ctx.beginPath();
        ctx.ellipse(1, 1, 7, 5, 0, 0, Math.PI * 2);
        ctx.fill();

        // Body
        ctx.fillStyle = this.shirtColor;
        ctx.fillRect(-5, -3, 10, 8);

        // Legs with walk animation
        const legOffset = Math.sin(this.walkFrame) * 2;
        ctx.fillStyle = this.pantsColor;
        ctx.fillRect(-4, 5, 3, 4 + (this.state !== 'idle' ? legOffset : 0));
        ctx.fillRect(1, 5, 3, 4 - (this.state !== 'idle' ? legOffset : 0));

        // Head
        ctx.fillStyle = this.skinColor;
        ctx.beginPath();
        ctx.arc(0, -5, 4, 0, Math.PI * 2);
        ctx.fill();

        ctx.restore();
    }
}

// ─── POLICE ────────────────────────────────────

class Police {
    constructor(x, y) {
        this.x = x;
        this.y = y;
        this.angle = 0;
        this.speed = 0;
        this.maxSpeed = 4;
        this.chaseSpeed = 5.5;
        this.health = 100;
        this.alive = true;
        this.state = 'patrol'; // patrol, chase, attack
        this.attackCooldown = 0;
        this.width = 16;
        this.height = 16;
        this.sirenPhase = Math.random() * Math.PI * 2;
        this.inVehicle = false;
        this.vehicle = null;
    }

    update(world, player, dt) {
        if (!this.alive) return;

        this.sirenPhase += dt * 8;
        if (this.attackCooldown > 0) this.attackCooldown -= dt;

        const dx = player.x - this.x;
        const dy = player.y - this.y;
        const dist = Math.sqrt(dx * dx + dy * dy);

        if (player.wantedLevel > 0) {
            this.state = 'chase';

            // Chase player
            const chaseAngle = Math.atan2(dy, dx);
            this.angle = chaseAngle;
            const spd = this.inVehicle ? this.chaseSpeed * 1.8 : this.chaseSpeed;
            this.x += Math.cos(this.angle) * spd;
            this.y += Math.sin(this.angle) * spd;

            // Attack if close
            if (dist < 25 && this.attackCooldown <= 0) {
                this.state = 'attack';
                this.attackCooldown = 1;
                return { attack: true, damage: 5 + player.wantedLevel * 2 };
            }
        } else {
            this.state = 'patrol';
            // Patrol randomly
            this.speed = 1;
            if (Math.random() < 0.01) {
                this.angle += (Math.random() - 0.5) * 0.5;
            }
            this.x += Math.cos(this.angle) * this.speed;
            this.y += Math.sin(this.angle) * this.speed;
        }

        // Keep in bounds
        if (!world.isWalkable(this.x, this.y)) {
            this.angle += Math.PI;
        }
        this.x = Math.max(10, Math.min(WORLD_WIDTH - 10, this.x));
        this.y = Math.max(10, Math.min(WORLD_HEIGHT - 10, this.y));

        return null;
    }

    takeDamage(amount) {
        this.health -= amount;
        if (this.health <= 0) {
            this.alive = false;
        }
    }

    render(ctx, camera) {
        if (!this.alive) return;

        const sx = this.x - camera.x + camera.hw;
        const sy = this.y - camera.y + camera.hh;

        if (sx < -30 || sx > camera.hw * 2 + 30 || sy < -30 || sy > camera.hh * 2 + 30) return;

        ctx.save();
        ctx.translate(sx, sy);
        ctx.rotate(this.angle + Math.PI / 2);

        // Shadow
        ctx.fillStyle = 'rgba(0,0,0,0.3)';
        ctx.beginPath();
        ctx.ellipse(1, 1, 8, 6, 0, 0, Math.PI * 2);
        ctx.fill();

        // Police body (blue uniform)
        ctx.fillStyle = '#1a1a66';
        ctx.fillRect(-6, -4, 12, 10);

        // Badge
        ctx.fillStyle = '#ffcc00';
        ctx.fillRect(-1, -2, 3, 3);

        // Legs
        ctx.fillStyle = '#1a1a44';
        ctx.fillRect(-5, 6, 4, 6);
        ctx.fillRect(1, 6, 4, 6);

        // Head
        ctx.fillStyle = '#e8b87a';
        ctx.beginPath();
        ctx.arc(0, -7, 5, 0, Math.PI * 2);
        ctx.fill();

        // Police hat
        ctx.fillStyle = '#111144';
        ctx.fillRect(-5, -12, 10, 4);
        ctx.fillRect(-6, -9, 12, 2);

        // Siren indicator
        const sirenColor = Math.sin(this.sirenPhase) > 0 ? '#ff0000' : '#0044ff';
        ctx.fillStyle = sirenColor;
        ctx.globalAlpha = this.state === 'chase' ? 0.8 : 0.2;
        ctx.beginPath();
        ctx.arc(0, -14, 2, 0, Math.PI * 2);
        ctx.fill();
        ctx.globalAlpha = 1;

        ctx.restore();
    }
}

// ─── POLICE CAR ────────────────────────────────

class PoliceCar extends Vehicle {
    constructor(x, y, angle) {
        super(x, y, angle, 3); // Use Sentinel body
        this.color = '#1a1a66';
        this.name = 'Police';
        this.maxSpeed = 9;
        this.accel = 0.07;
        this.handling = 0.04;
        this.isPolice = true;
        this.sirenPhase = 0;
    }

    render(ctx, camera) {
        super.render(ctx, camera);

        const sx = this.x - camera.x + camera.hw;
        const sy = this.y - camera.y + camera.hh;

        if (sx < -100 || sx > camera.hw * 2 + 100 || sy < -100 || sy > camera.hh * 2 + 100) return;

        this.sirenPhase += 0.15;

        // Siren lights on top
        ctx.save();
        ctx.translate(sx, sy);
        ctx.rotate(this.angle);

        const r = Math.sin(this.sirenPhase) > 0;
        ctx.fillStyle = r ? '#ff0000' : '#0044ff';
        ctx.globalAlpha = 0.8;
        ctx.beginPath();
        ctx.arc(5, -4, 3, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = r ? '#0044ff' : '#ff0000';
        ctx.beginPath();
        ctx.arc(5, 4, 3, 0, Math.PI * 2);
        ctx.fill();
        ctx.globalAlpha = 1;

        // "POLICE" text - simplified
        ctx.fillStyle = '#ffffff';
        ctx.font = '6px sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText('VCPD', -5, 3);

        ctx.restore();
    }
}

export { Player, Vehicle, VEHICLE_TYPES, NPC, Police, PoliceCar };
