// ============================================
// Neon Vices - World Generation
// Procedural city with roads, buildings, parks
// ============================================

const TILE_SIZE = 64;
const WORLD_TILES_X = 100;
const WORLD_TILES_Y = 100;
const WORLD_WIDTH = WORLD_TILES_X * TILE_SIZE;
const WORLD_HEIGHT = WORLD_TILES_Y * TILE_SIZE;

// Tile types
const TILE = {
    GRASS: 0,
    ROAD_H: 1,
    ROAD_V: 2,
    ROAD_CROSS: 3,
    SIDEWALK: 4,
    BUILDING: 5,
    WATER: 6,
    SAND: 7,
    PARK: 8,
    PARKING: 9,
};

// Building data for rendering
const BUILDING_COLORS = [
    '#4a4a5e', '#5a4a6e', '#3a5a6e', '#6a5a4a', '#4a6a5a',
    '#5e5e7e', '#7e5e5e', '#5e7e6e', '#6e6e4e', '#8e7e6e',
    '#3a3a4e', '#4e3a5e', '#3a4e5e', '#5e4e3a', '#3a5e4a',
    '#7a6a8e', '#8e6a7a', '#6a8e7a', '#7a7a5a', '#9a8a7a',
];

const WINDOW_COLORS = ['#ffee88', '#88ccff', '#ff8888', '#88ff88', '#ffffff', '#ffd700'];

class World {
    constructor() {
        this.tiles = [];
        this.buildings = [];
        this.trees = [];
        this.streetLights = [];
        this.spawnPoints = [];
        this.vehicleSpawns = [];
        this.generate();
    }

    generate() {
        // Initialize with grass
        this.tiles = Array.from({ length: WORLD_TILES_Y }, () =>
            Array.from({ length: WORLD_TILES_X }, () => TILE.GRASS)
        );

        // Create water border (ocean on south and east)
        this._generateWater();

        // Create beach
        this._generateBeach();

        // Create road grid
        this._generateRoads();

        // Create city blocks (buildings)
        this._generateBuildings();

        // Create parks
        this._generateParks();

        // Create parking lots
        this._generateParkingLots();

        // Add trees
        this._generateTrees();

        // Add street lights along roads
        this._generateStreetLights();

        // Set spawn points
        this._generateSpawns();
    }

    _generateWater() {
        // Ocean on the south and east edges
        for (let y = 0; y < WORLD_TILES_Y; y++) {
            for (let x = 0; x < WORLD_TILES_X; x++) {
                if (y >= WORLD_TILES_Y - 8 || x >= WORLD_TILES_X - 8) {
                    this.tiles[y][x] = TILE.WATER;
                }
                // Small lake in the middle-north area
                const dx = x - 30, dy = y - 20;
                if (dx * dx + dy * dy < 25) {
                    this.tiles[y][x] = TILE.WATER;
                }
            }
        }
    }

    _generateBeach() {
        for (let y = 0; y < WORLD_TILES_Y; y++) {
            for (let x = 0; x < WORLD_TILES_X; x++) {
                if (this.tiles[y][x] === TILE.WATER) continue;
                // Check adjacency to water
                for (let dy = -2; dy <= 2; dy++) {
                    for (let dx = -2; dx <= 2; dx++) {
                        const ny = y + dy, nx = x + dx;
                        if (ny >= 0 && ny < WORLD_TILES_Y && nx >= 0 && nx < WORLD_TILES_X) {
                            if (this.tiles[ny][nx] === TILE.WATER && this.tiles[y][x] === TILE.GRASS) {
                                this.tiles[y][x] = TILE.SAND;
                            }
                        }
                    }
                }
            }
        }
    }

    _generateRoads() {
        // Main highways
        const hRoads = [10, 20, 30, 40, 50, 60, 70, 80];
        const vRoads = [10, 20, 30, 40, 50, 60, 70, 80];

        // Horizontal roads
        for (const ry of hRoads) {
            if (ry >= WORLD_TILES_Y - 8) continue;
            for (let x = 2; x < WORLD_TILES_X - 8; x++) {
                if (this.tiles[ry][x] === TILE.WATER || this.tiles[ry][x] === TILE.SAND) continue;
                this.tiles[ry][x] = TILE.ROAD_H;
                // Sidewalks
                if (ry - 1 >= 0 && this.tiles[ry - 1][x] !== TILE.WATER)
                    this.tiles[ry - 1][x] = TILE.SIDEWALK;
                if (ry + 1 < WORLD_TILES_Y && this.tiles[ry + 1][x] !== TILE.WATER)
                    this.tiles[ry + 1][x] = TILE.SIDEWALK;
            }
        }

        // Vertical roads
        for (const rx of vRoads) {
            if (rx >= WORLD_TILES_X - 8) continue;
            for (let y = 2; y < WORLD_TILES_Y - 8; y++) {
                if (this.tiles[y][rx] === TILE.WATER || this.tiles[y][rx] === TILE.SAND) continue;
                this.tiles[y][rx] = TILE.ROAD_V;
                if (rx - 1 >= 0 && this.tiles[y][rx - 1] !== TILE.WATER && this.tiles[y][rx - 1] !== TILE.ROAD_H)
                    this.tiles[y][rx - 1] = TILE.SIDEWALK;
                if (rx + 1 < WORLD_TILES_X && this.tiles[y][rx + 1] !== TILE.WATER && this.tiles[y][rx + 1] !== TILE.ROAD_H)
                    this.tiles[y][rx + 1] = TILE.SIDEWALK;
            }
        }

        // Intersections
        for (const ry of hRoads) {
            for (const rx of vRoads) {
                if (ry < WORLD_TILES_Y - 8 && rx < WORLD_TILES_X - 8) {
                    this.tiles[ry][rx] = TILE.ROAD_CROSS;
                }
            }
        }

        // Add some secondary roads between main ones
        for (let i = 0; i < hRoads.length - 1; i++) {
            const midY = Math.floor((hRoads[i] + hRoads[i + 1]) / 2);
            if (midY >= WORLD_TILES_Y - 8) continue;
            for (let x = 2; x < WORLD_TILES_X - 8; x++) {
                if (this.tiles[midY][x] === TILE.WATER || this.tiles[midY][x] === TILE.SAND) continue;
                if (this.tiles[midY][x] === TILE.GRASS) {
                    this.tiles[midY][x] = TILE.ROAD_H;
                }
            }
        }
        for (let i = 0; i < vRoads.length - 1; i++) {
            const midX = Math.floor((vRoads[i] + vRoads[i + 1]) / 2);
            if (midX >= WORLD_TILES_X - 8) continue;
            for (let y = 2; y < WORLD_TILES_Y - 8; y++) {
                if (this.tiles[y][midX] === TILE.WATER || this.tiles[y][midX] === TILE.SAND) continue;
                if (this.tiles[y][midX] === TILE.GRASS) {
                    this.tiles[y][midX] = TILE.ROAD_V;
                }
            }
        }
    }

    _generateBuildings() {
        const seededRandom = this._seededRandom(42);

        for (let y = 3; y < WORLD_TILES_Y - 10; y++) {
            for (let x = 3; x < WORLD_TILES_X - 10; x++) {
                if (this.tiles[y][x] !== TILE.GRASS) continue;

                // Only place buildings near sidewalks
                let nearSidewalk = false;
                for (let dy = -1; dy <= 1; dy++) {
                    for (let dx = -1; dx <= 1; dx++) {
                        const ny = y + dy, nx = x + dx;
                        if (ny >= 0 && ny < WORLD_TILES_Y && nx >= 0 && nx < WORLD_TILES_X) {
                            if (this.tiles[ny][nx] === TILE.SIDEWALK) nearSidewalk = true;
                        }
                    }
                }

                if (!nearSidewalk) continue;
                if (seededRandom() > 0.3) continue;

                // Determine building size (1x1 to 3x3 tiles)
                const bw = Math.floor(seededRandom() * 3) + 1;
                const bh = Math.floor(seededRandom() * 3) + 1;

                // Check if space is clear
                let canPlace = true;
                for (let dy = 0; dy < bh; dy++) {
                    for (let dx = 0; dx < bw; dx++) {
                        const ny = y + dy, nx = x + dx;
                        if (ny >= WORLD_TILES_Y - 8 || nx >= WORLD_TILES_X - 8 ||
                            this.tiles[ny][nx] !== TILE.GRASS) {
                            canPlace = false;
                        }
                    }
                }

                if (!canPlace) continue;

                const color = BUILDING_COLORS[Math.floor(seededRandom() * BUILDING_COLORS.length)];
                const floors = Math.floor(seededRandom() * 8) + 1;
                const windowColor = WINDOW_COLORS[Math.floor(seededRandom() * WINDOW_COLORS.length)];

                const building = {
                    x: x * TILE_SIZE,
                    y: y * TILE_SIZE,
                    w: bw * TILE_SIZE,
                    h: bh * TILE_SIZE,
                    color,
                    floors,
                    windowColor,
                    roofColor: this._lightenColor(color, 20),
                };

                this.buildings.push(building);

                for (let dy = 0; dy < bh; dy++) {
                    for (let dx = 0; dx < bw; dx++) {
                        this.tiles[y + dy][x + dx] = TILE.BUILDING;
                    }
                }
            }
        }
    }

    _generateParks() {
        // Create a few park areas
        const parkLocations = [
            { x: 12, y: 12, w: 6, h: 6 },
            { x: 42, y: 32, w: 5, h: 5 },
            { x: 62, y: 52, w: 7, h: 4 },
            { x: 22, y: 62, w: 4, h: 6 },
        ];

        for (const park of parkLocations) {
            for (let dy = 0; dy < park.h; dy++) {
                for (let dx = 0; dx < park.w; dx++) {
                    const py = park.y + dy, px = park.x + dx;
                    if (py < WORLD_TILES_Y - 8 && px < WORLD_TILES_X - 8) {
                        if (this.tiles[py][px] === TILE.GRASS || this.tiles[py][px] === TILE.BUILDING) {
                            this.tiles[py][px] = TILE.PARK;
                        }
                    }
                }
            }
        }
    }

    _generateParkingLots() {
        const seededRandom = this._seededRandom(99);
        const parkingSpots = [
            { x: 32, y: 12, w: 4, h: 3 },
            { x: 52, y: 22, w: 3, h: 4 },
            { x: 72, y: 42, w: 4, h: 3 },
            { x: 15, y: 42, w: 3, h: 3 },
        ];

        for (const lot of parkingSpots) {
            for (let dy = 0; dy < lot.h; dy++) {
                for (let dx = 0; dx < lot.w; dx++) {
                    const py = lot.y + dy, px = lot.x + dx;
                    if (py < WORLD_TILES_Y - 8 && px < WORLD_TILES_X - 8) {
                        if (this.tiles[py][px] === TILE.GRASS) {
                            this.tiles[py][px] = TILE.PARKING;
                        }
                    }
                }
            }
            // Spawn vehicles in parking lots
            for (let i = 0; i < 3; i++) {
                this.vehicleSpawns.push({
                    x: (lot.x + Math.floor(seededRandom() * lot.w)) * TILE_SIZE + TILE_SIZE / 2,
                    y: (lot.y + Math.floor(seededRandom() * lot.h)) * TILE_SIZE + TILE_SIZE / 2,
                    angle: seededRandom() * Math.PI * 2,
                });
            }
        }
    }

    _generateTrees() {
        const seededRandom = this._seededRandom(123);
        for (let y = 0; y < WORLD_TILES_Y; y++) {
            for (let x = 0; x < WORLD_TILES_X; x++) {
                if ((this.tiles[y][x] === TILE.GRASS || this.tiles[y][x] === TILE.PARK) && seededRandom() < 0.08) {
                    this.trees.push({
                        x: x * TILE_SIZE + seededRandom() * TILE_SIZE,
                        y: y * TILE_SIZE + seededRandom() * TILE_SIZE,
                        size: 8 + seededRandom() * 12,
                        color: this.tiles[y][x] === TILE.PARK ?
                            `hsl(${120 + seededRandom() * 30}, ${60 + seededRandom() * 20}%, ${25 + seededRandom() * 15}%)` :
                            `hsl(${100 + seededRandom() * 40}, ${50 + seededRandom() * 20}%, ${20 + seededRandom() * 15}%)`,
                    });
                }
            }
        }
    }

    _generateStreetLights() {
        for (let y = 0; y < WORLD_TILES_Y; y++) {
            for (let x = 0; x < WORLD_TILES_X; x++) {
                if (this.tiles[y][x] === TILE.SIDEWALK && x % 5 === 0 && y % 5 === 0) {
                    this.streetLights.push({
                        x: x * TILE_SIZE + TILE_SIZE / 2,
                        y: y * TILE_SIZE + TILE_SIZE / 2,
                    });
                }
            }
        }
    }

    _generateSpawns() {
        // Player spawn on a road intersection
        this.playerSpawn = { x: 15 * TILE_SIZE + TILE_SIZE / 2, y: 15 * TILE_SIZE + TILE_SIZE / 2 };

        // Vehicle spawns on roads
        const seededRandom = this._seededRandom(777);
        for (let y = 0; y < WORLD_TILES_Y; y++) {
            for (let x = 0; x < WORLD_TILES_X; x++) {
                if ((this.tiles[y][x] === TILE.ROAD_H || this.tiles[y][x] === TILE.ROAD_V) && seededRandom() < 0.01) {
                    this.vehicleSpawns.push({
                        x: x * TILE_SIZE + TILE_SIZE / 2,
                        y: y * TILE_SIZE + TILE_SIZE / 2,
                        angle: this.tiles[y][x] === TILE.ROAD_H ? 0 : Math.PI / 2,
                    });
                }
            }
        }

        // NPC spawn points on sidewalks
        for (let y = 0; y < WORLD_TILES_Y; y++) {
            for (let x = 0; x < WORLD_TILES_X; x++) {
                if (this.tiles[y][x] === TILE.SIDEWALK && seededRandom() < 0.02) {
                    this.spawnPoints.push({
                        x: x * TILE_SIZE + TILE_SIZE / 2,
                        y: y * TILE_SIZE + TILE_SIZE / 2,
                    });
                }
            }
        }
    }

    getTile(x, y) {
        const tx = Math.floor(x / TILE_SIZE);
        const ty = Math.floor(y / TILE_SIZE);
        if (tx < 0 || tx >= WORLD_TILES_X || ty < 0 || ty >= WORLD_TILES_Y) return TILE.WATER;
        return this.tiles[ty][tx];
    }

    isWalkable(x, y) {
        const tile = this.getTile(x, y);
        return tile !== TILE.WATER && tile !== TILE.BUILDING;
    }

    isDrivable(x, y) {
        const tile = this.getTile(x, y);
        return tile === TILE.ROAD_H || tile === TILE.ROAD_V || tile === TILE.ROAD_CROSS ||
               tile === TILE.PARKING || tile === TILE.SIDEWALK || tile === TILE.GRASS ||
               tile === TILE.SAND || tile === TILE.PARK;
    }

    _seededRandom(seed) {
        let s = seed;
        return () => {
            s = (s * 16807 + 0) % 2147483647;
            return (s - 1) / 2147483646;
        };
    }

    _lightenColor(hex, percent) {
        const num = parseInt(hex.replace('#', ''), 16);
        const amt = Math.round(2.55 * percent);
        const R = Math.min(255, (num >> 16) + amt);
        const G = Math.min(255, ((num >> 8) & 0x00FF) + amt);
        const B = Math.min(255, (num & 0x0000FF) + amt);
        return `#${(1 << 24 | R << 16 | G << 8 | B).toString(16).slice(1)}`;
    }

    renderTiles(ctx, camera) {
        const startX = Math.max(0, Math.floor((camera.x - camera.hw) / TILE_SIZE));
        const endX = Math.min(WORLD_TILES_X, Math.ceil((camera.x + camera.hw) / TILE_SIZE) + 1);
        const startY = Math.max(0, Math.floor((camera.y - camera.hh) / TILE_SIZE));
        const endY = Math.min(WORLD_TILES_Y, Math.ceil((camera.y + camera.hh) / TILE_SIZE) + 1);

        for (let y = startY; y < endY; y++) {
            for (let x = startX; x < endX; x++) {
                const tile = this.tiles[y][x];
                const sx = x * TILE_SIZE - camera.x + camera.hw;
                const sy = y * TILE_SIZE - camera.y + camera.hh;

                switch (tile) {
                    case TILE.GRASS:
                        ctx.fillStyle = '#2d5a1e';
                        ctx.fillRect(sx, sy, TILE_SIZE + 1, TILE_SIZE + 1);
                        break;
                    case TILE.ROAD_H:
                    case TILE.ROAD_V:
                    case TILE.ROAD_CROSS:
                        ctx.fillStyle = '#3a3a3a';
                        ctx.fillRect(sx, sy, TILE_SIZE + 1, TILE_SIZE + 1);
                        // Road markings
                        ctx.fillStyle = '#ffcc00';
                        if (tile === TILE.ROAD_H || tile === TILE.ROAD_CROSS) {
                            if (x % 3 === 0) {
                                ctx.fillRect(sx + 10, sy + TILE_SIZE / 2 - 1, TILE_SIZE - 20, 2);
                            }
                        }
                        if (tile === TILE.ROAD_V || tile === TILE.ROAD_CROSS) {
                            if (y % 3 === 0) {
                                ctx.fillRect(sx + TILE_SIZE / 2 - 1, sy + 10, 2, TILE_SIZE - 20);
                            }
                        }
                        break;
                    case TILE.SIDEWALK:
                        ctx.fillStyle = '#888888';
                        ctx.fillRect(sx, sy, TILE_SIZE + 1, TILE_SIZE + 1);
                        // Sidewalk grid lines
                        ctx.strokeStyle = '#777777';
                        ctx.lineWidth = 0.5;
                        ctx.strokeRect(sx, sy, TILE_SIZE, TILE_SIZE);
                        break;
                    case TILE.BUILDING:
                        ctx.fillStyle = '#2a2a3a';
                        ctx.fillRect(sx, sy, TILE_SIZE + 1, TILE_SIZE + 1);
                        break;
                    case TILE.WATER:
                        const waterAnim = Math.sin(Date.now() / 1000 + x * 0.5 + y * 0.3) * 10;
                        ctx.fillStyle = `rgb(${20 + waterAnim}, ${80 + waterAnim}, ${140 + waterAnim})`;
                        ctx.fillRect(sx, sy, TILE_SIZE + 1, TILE_SIZE + 1);
                        break;
                    case TILE.SAND:
                        ctx.fillStyle = '#c2a645';
                        ctx.fillRect(sx, sy, TILE_SIZE + 1, TILE_SIZE + 1);
                        break;
                    case TILE.PARK:
                        ctx.fillStyle = '#1e7a1e';
                        ctx.fillRect(sx, sy, TILE_SIZE + 1, TILE_SIZE + 1);
                        break;
                    case TILE.PARKING:
                        ctx.fillStyle = '#4a4a4a';
                        ctx.fillRect(sx, sy, TILE_SIZE + 1, TILE_SIZE + 1);
                        // Parking lines
                        ctx.strokeStyle = '#ffffff';
                        ctx.lineWidth = 1;
                        ctx.setLineDash([]);
                        if (x % 2 === 0) {
                            ctx.beginPath();
                            ctx.moveTo(sx + TILE_SIZE, sy);
                            ctx.lineTo(sx + TILE_SIZE, sy + TILE_SIZE);
                            ctx.stroke();
                        }
                        break;
                }
            }
        }
    }

    renderBuildings(ctx, camera) {
        for (const b of this.buildings) {
            const sx = b.x - camera.x + camera.hw;
            const sy = b.y - camera.y + camera.hh;

            // Skip if off screen
            if (sx + b.w < -50 || sx > camera.hw * 2 + 50 ||
                sy + b.h < -50 || sy > camera.hh * 2 + 50) continue;

            // Building shadow
            ctx.fillStyle = 'rgba(0,0,0,0.3)';
            ctx.fillRect(sx + 4, sy + 4, b.w, b.h);

            // Building body
            ctx.fillStyle = b.color;
            ctx.fillRect(sx, sy, b.w, b.h);

            // Building border
            ctx.strokeStyle = 'rgba(0,0,0,0.4)';
            ctx.lineWidth = 1;
            ctx.strokeRect(sx, sy, b.w, b.h);

            // Roof line
            ctx.fillStyle = b.roofColor;
            ctx.fillRect(sx + 2, sy + 2, b.w - 4, 4);

            // Windows
            const windowSize = 6;
            const windowGap = 10;
            const windowsPerRow = Math.floor((b.w - 10) / windowGap);
            const windowRows = Math.floor((b.h - 10) / windowGap);

            for (let wy = 0; wy < Math.min(windowRows, b.floors); wy++) {
                for (let wx = 0; wx < windowsPerRow; wx++) {
                    const lit = Math.sin(b.x + wx * 3 + wy * 7 + Date.now() / 5000) > 0;
                    ctx.fillStyle = lit ? b.windowColor : 'rgba(0,0,0,0.3)';
                    ctx.globalAlpha = lit ? 0.8 : 0.5;
                    ctx.fillRect(
                        sx + 6 + wx * windowGap,
                        sy + 10 + wy * windowGap,
                        windowSize, windowSize
                    );
                }
            }
            ctx.globalAlpha = 1;
        }
    }

    renderTrees(ctx, camera) {
        for (const tree of this.trees) {
            const sx = tree.x - camera.x + camera.hw;
            const sy = tree.y - camera.y + camera.hh;

            if (sx < -30 || sx > camera.hw * 2 + 30 || sy < -30 || sy > camera.hh * 2 + 30) continue;

            // Tree shadow
            ctx.fillStyle = 'rgba(0,0,0,0.2)';
            ctx.beginPath();
            ctx.ellipse(sx + 3, sy + 3, tree.size, tree.size * 0.7, 0, 0, Math.PI * 2);
            ctx.fill();

            // Tree trunk
            ctx.fillStyle = '#4a3520';
            ctx.fillRect(sx - 2, sy - 2, 4, 4);

            // Tree foliage
            ctx.fillStyle = tree.color;
            ctx.beginPath();
            ctx.arc(sx, sy, tree.size, 0, Math.PI * 2);
            ctx.fill();
        }
    }

    renderStreetLights(ctx, camera, timeOfDay) {
        if (timeOfDay > 0.3 && timeOfDay < 0.7) return; // Only render glow at night

        for (const light of this.streetLights) {
            const sx = light.x - camera.x + camera.hw;
            const sy = light.y - camera.y + camera.hh;

            if (sx < -50 || sx > camera.hw * 2 + 50 || sy < -50 || sy > camera.hh * 2 + 50) continue;

            // Light pole
            ctx.fillStyle = '#555';
            ctx.fillRect(sx - 1, sy - 8, 2, 16);

            // Light glow
            const nightIntensity = timeOfDay < 0.3 ? (0.3 - timeOfDay) / 0.3 : (timeOfDay - 0.7) / 0.3;
            const gradient = ctx.createRadialGradient(sx, sy, 0, sx, sy, 40);
            gradient.addColorStop(0, `rgba(255, 220, 150, ${0.3 * nightIntensity})`);
            gradient.addColorStop(1, 'rgba(255, 220, 150, 0)');
            ctx.fillStyle = gradient;
            ctx.beginPath();
            ctx.arc(sx, sy, 40, 0, Math.PI * 2);
            ctx.fill();
        }
    }

    renderMinimap(ctx, playerX, playerY, entities) {
        const scale = 200 / WORLD_WIDTH;
        ctx.clearRect(0, 0, 200, 200);

        // Render simplified map
        const tileRenderSize = Math.max(1, Math.ceil(TILE_SIZE * scale));
        for (let y = 0; y < WORLD_TILES_Y; y += 2) {
            for (let x = 0; x < WORLD_TILES_X; x += 2) {
                const sx = x * TILE_SIZE * scale;
                const sy = y * TILE_SIZE * scale;
                const tile = this.tiles[y][x];

                switch (tile) {
                    case TILE.GRASS: ctx.fillStyle = '#2d5a1e'; break;
                    case TILE.ROAD_H: case TILE.ROAD_V: case TILE.ROAD_CROSS: ctx.fillStyle = '#555'; break;
                    case TILE.SIDEWALK: ctx.fillStyle = '#777'; break;
                    case TILE.BUILDING: ctx.fillStyle = '#444'; break;
                    case TILE.WATER: ctx.fillStyle = '#1a5a8a'; break;
                    case TILE.SAND: ctx.fillStyle = '#c2a645'; break;
                    case TILE.PARK: ctx.fillStyle = '#1e7a1e'; break;
                    case TILE.PARKING: ctx.fillStyle = '#4a4a4a'; break;
                    default: ctx.fillStyle = '#333';
                }
                ctx.fillRect(sx, sy, tileRenderSize * 2, tileRenderSize * 2);
            }
        }

        // Player blip
        const px = playerX * scale;
        const py = playerY * scale;
        ctx.fillStyle = '#00ff00';
        ctx.beginPath();
        ctx.arc(px, py, 3, 0, Math.PI * 2);
        ctx.fill();

        // Mission markers
        if (entities && entities.missionMarker) {
            const mx = entities.missionMarker.x * scale;
            const my = entities.missionMarker.y * scale;
            ctx.fillStyle = '#ff6ec7';
            ctx.beginPath();
            ctx.arc(mx, my, 3, 0, Math.PI * 2);
            ctx.fill();
        }
    }
}

export { World, TILE, TILE_SIZE, WORLD_WIDTH, WORLD_HEIGHT, WORLD_TILES_X, WORLD_TILES_Y };
