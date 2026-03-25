// ============================================
// Neon Vices - Mission System
// ============================================

import { TILE_SIZE } from './world.js';

const MISSIONS = [
    {
        id: 'intro',
        title: 'WELCOME TO NEON CITY',
        description: 'Explore the city. Find a vehicle and drive around.',
        type: 'explore',
        target: null,
        reward: 200,
        completed: false,
    },
    {
        id: 'first_ride',
        title: 'GRAND THEFT AUTO',
        description: 'Steal a car and drive to the marked location.',
        type: 'drive_to',
        target: { x: 40 * TILE_SIZE, y: 40 * TILE_SIZE },
        requireVehicle: true,
        reward: 500,
        completed: false,
    },
    {
        id: 'enforcer',
        title: 'STREET JUSTICE',
        description: 'Take out 3 gang members around the city.',
        type: 'kill_count',
        target: null,
        killsRequired: 3,
        killsCurrent: 0,
        reward: 1000,
        completed: false,
    },
    {
        id: 'speed_demon',
        title: 'SPEED DEMON',
        description: 'Reach the checkpoint in under 30 seconds.',
        type: 'timed_drive',
        target: { x: 60 * TILE_SIZE, y: 30 * TILE_SIZE },
        timeLimit: 30,
        timer: 0,
        reward: 1500,
        completed: false,
    },
    {
        id: 'collector',
        title: 'THE COLLECTOR',
        description: 'Drive to 3 pickup locations around Neon City.',
        type: 'multi_pickup',
        pickups: [
            { x: 25 * TILE_SIZE, y: 50 * TILE_SIZE, collected: false },
            { x: 55 * TILE_SIZE, y: 15 * TILE_SIZE, collected: false },
            { x: 70 * TILE_SIZE, y: 60 * TILE_SIZE, collected: false },
        ],
        reward: 2000,
        completed: false,
    },
    {
        id: 'escape',
        title: 'GREAT ESCAPE',
        description: 'Get a 3-star wanted level and survive for 60 seconds.',
        type: 'survive',
        wantedRequired: 3,
        surviveTime: 60,
        timer: 0,
        active: false,
        reward: 3000,
        completed: false,
    },
    {
        id: 'drag_race',
        title: 'DRAG RACE',
        description: 'Race to the finish line! Drive fast through the city.',
        type: 'drive_to',
        target: { x: 75 * TILE_SIZE, y: 75 * TILE_SIZE },
        requireVehicle: true,
        reward: 2500,
        completed: false,
    },
    {
        id: 'package_run',
        title: 'PACKAGE RUN',
        description: 'Deliver packages to 4 locations across the city.',
        type: 'multi_pickup',
        pickups: [
            { x: 15 * TILE_SIZE, y: 30 * TILE_SIZE, collected: false },
            { x: 35 * TILE_SIZE, y: 60 * TILE_SIZE, collected: false },
            { x: 65 * TILE_SIZE, y: 20 * TILE_SIZE, collected: false },
            { x: 50 * TILE_SIZE, y: 70 * TILE_SIZE, collected: false },
        ],
        reward: 3500,
        completed: false,
    },
];

class MissionSystem {
    constructor() {
        this.missions = MISSIONS.map(m => ({ ...m, pickups: m.pickups ? m.pickups.map(p => ({ ...p })) : null }));
        this.currentMissionIndex = 0;
        this.missionActive = false;
        this.missionMarker = null;
        this.notification = null;
        this.notificationTimer = 0;
    }

    getCurrentMission() {
        if (this.currentMissionIndex >= this.missions.length) return null;
        return this.missions[this.currentMissionIndex];
    }

    startNextMission() {
        const mission = this.getCurrentMission();
        if (!mission) return;
        this.missionActive = true;
        this.showNotification(mission.title);

        if (mission.target) {
            this.missionMarker = { x: mission.target.x, y: mission.target.y };
        } else if (mission.pickups) {
            const nextPickup = mission.pickups.find(p => !p.collected);
            if (nextPickup) {
                this.missionMarker = { x: nextPickup.x, y: nextPickup.y };
            }
        }

        if (mission.type === 'timed_drive') {
            mission.timer = mission.timeLimit;
        }
        if (mission.type === 'survive') {
            mission.timer = 0;
            mission.active = false;
        }
    }

    update(player, dt) {
        if (this.notificationTimer > 0) {
            this.notificationTimer -= dt;
            if (this.notificationTimer <= 0) {
                this.notification = null;
            }
        }

        if (!this.missionActive) {
            this.startNextMission();
            return;
        }

        const mission = this.getCurrentMission();
        if (!mission || mission.completed) return;

        switch (mission.type) {
            case 'explore':
                // Auto-complete after entering a vehicle
                if (player.inVehicle) {
                    this.completeMission(player);
                }
                break;

            case 'drive_to':
                if (mission.requireVehicle && !player.inVehicle) break;
                const dx = player.x - mission.target.x;
                const dy = player.y - mission.target.y;
                if (Math.sqrt(dx * dx + dy * dy) < 60) {
                    this.completeMission(player);
                }
                break;

            case 'kill_count':
                // killsCurrent is updated externally
                if (mission.killsCurrent >= mission.killsRequired) {
                    this.completeMission(player);
                }
                break;

            case 'timed_drive':
                if (!player.inVehicle) break;
                mission.timer -= dt;
                if (mission.timer <= 0) {
                    this.failMission();
                    break;
                }
                const tdx = player.x - mission.target.x;
                const tdy = player.y - mission.target.y;
                if (Math.sqrt(tdx * tdx + tdy * tdy) < 60) {
                    this.completeMission(player);
                }
                break;

            case 'multi_pickup':
                const nextPickup = mission.pickups.find(p => !p.collected);
                if (nextPickup) {
                    const pdx = player.x - nextPickup.x;
                    const pdy = player.y - nextPickup.y;
                    if (Math.sqrt(pdx * pdx + pdy * pdy) < 60) {
                        nextPickup.collected = true;
                        // Check for next pickup
                        const next = mission.pickups.find(p => !p.collected);
                        if (next) {
                            this.missionMarker = { x: next.x, y: next.y };
                            this.showNotification('PACKAGE COLLECTED');
                        } else {
                            this.completeMission(player);
                        }
                    }
                }
                break;

            case 'survive':
                if (!mission.active) {
                    if (player.wantedLevel >= mission.wantedRequired) {
                        mission.active = true;
                        mission.timer = 0;
                        this.showNotification('SURVIVE!');
                    }
                } else {
                    mission.timer += dt;
                    if (mission.timer >= mission.surviveTime) {
                        this.completeMission(player);
                    }
                    if (player.wantedLevel < mission.wantedRequired) {
                        mission.timer = Math.max(0, mission.timer - dt * 2);
                    }
                }
                break;
        }
    }

    completeMission(player) {
        const mission = this.getCurrentMission();
        if (!mission) return;
        mission.completed = true;
        player.money += mission.reward;
        this.missionActive = false;
        this.missionMarker = null;
        this.showNotification(`MISSION COMPLETE!\n+$${mission.reward}`);
        this.currentMissionIndex++;
    }

    failMission() {
        this.showNotification('MISSION FAILED');
        // Reset current mission
        const mission = this.getCurrentMission();
        if (mission) {
            if (mission.type === 'timed_drive') mission.timer = mission.timeLimit;
            if (mission.pickups) mission.pickups.forEach(p => p.collected = false);
            if (mission.type === 'kill_count') mission.killsCurrent = 0;
        }
        this.missionActive = false;
        this.missionMarker = null;
    }

    registerKill() {
        const mission = this.getCurrentMission();
        if (mission && mission.type === 'kill_count' && !mission.completed) {
            mission.killsCurrent++;
        }
    }

    showNotification(text) {
        this.notification = text;
        this.notificationTimer = 3;
    }

    getMissionText() {
        const mission = this.getCurrentMission();
        if (!mission) return 'ALL MISSIONS COMPLETE - FREE ROAM';

        let text = mission.description;
        if (mission.type === 'timed_drive' && this.missionActive) {
            text += ` (${Math.ceil(mission.timer)}s)`;
        }
        if (mission.type === 'kill_count') {
            text += ` (${mission.killsCurrent}/${mission.killsRequired})`;
        }
        if (mission.type === 'survive' && mission.active) {
            text += ` (${Math.ceil(mission.surviveTime - mission.timer)}s)`;
        }
        return text;
    }

    renderMarkers(ctx, camera) {
        if (!this.missionMarker) return;

        const sx = this.missionMarker.x - camera.x + camera.hw;
        const sy = this.missionMarker.y - camera.y + camera.hh;

        // Pulsing marker
        const pulse = Math.sin(Date.now() / 200) * 0.3 + 0.7;
        const size = 20 * pulse;

        // Outer glow
        ctx.fillStyle = `rgba(255, 110, 199, ${0.2 * pulse})`;
        ctx.beginPath();
        ctx.arc(sx, sy, size + 10, 0, Math.PI * 2);
        ctx.fill();

        // Arrow marker
        ctx.fillStyle = `rgba(255, 110, 199, ${pulse})`;
        ctx.beginPath();
        ctx.moveTo(sx, sy - size);
        ctx.lineTo(sx + size * 0.6, sy);
        ctx.lineTo(sx, sy - size * 0.3);
        ctx.lineTo(sx - size * 0.6, sy);
        ctx.closePath();
        ctx.fill();

        // Direction indicator if off screen
        if (sx < 0 || sx > camera.hw * 2 || sy < 0 || sy > camera.hh * 2) {
            const angle = Math.atan2(
                this.missionMarker.y - camera.y,
                this.missionMarker.x - camera.x
            );
            const indicatorX = camera.hw + Math.cos(angle) * (camera.hw - 40);
            const indicatorY = camera.hh + Math.sin(angle) * (camera.hh - 40);

            ctx.fillStyle = '#ff6ec7';
            ctx.beginPath();
            ctx.save();
            ctx.translate(indicatorX, indicatorY);
            ctx.rotate(angle);
            ctx.moveTo(15, 0);
            ctx.lineTo(-5, -8);
            ctx.lineTo(-5, 8);
            ctx.closePath();
            ctx.fill();
            ctx.restore();
        }
    }
}

export { MissionSystem };
