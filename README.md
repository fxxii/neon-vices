# Neon Vices: Underworld

![Neon Vices: Underworld](assets/header.png)

**[🎮 PLAY THE DEMO NOW IN YOUR BROWSER](https://fxxii.github.io/neon-vices/)**

## 🌃 The Vision
**Neon Vices: Underworld** is a high-performance, open-world action engine built entirely for the modern web. Inspired by the neon-drenched aesthetics of the 80s and the raw energy of urban exploration, this project pushes the boundaries of what is possible in a browser-based environment.

Experience a living, breathing city with procedurally generated districts, reactive AI, and a high-fidelity physics engine—all accessible with a single click.

---

## 🚀 Key Features

- **🌐 Procedural Urban Synthesis**: A massive, unique city generated on every load, featuring complex road networks, dense building clusters, and coastal districts.
- **🏎️ Advanced Vehicle Dynamics**: 8 distinct vehicle classes with custom handling, acceleration, braking, and nitro systems.
- **🎼 Reactive Synthwave Audio**: A fully procedural music engine that evolves with your gameplay, alongside a suite of custom-synthesized sound effects.
- **🚔 Dynamic Wanted System**: A tiered police response system that scales in intensity based on your actions.
- **🕒 Living World**: A complete day/night cycle that transforms the city's atmosphere, complete with dynamic lighting and neon glow.
- **🎯 Mission-Driven Mastery**: A modular mission system featuring diverse objectives from high-speed deliveries to intense survival challenges.

---

## 🛠️ Technology Stack

- **Core**: Pure JavaScript (ES6 Modules)
- **Graphics**: HTML5 Canvas API with custom lighting and shadow shaders.
- **Audio**: Web Audio API for real-time procedural synthesis.
- **Styling**: Vanilla CSS3 with glassmorphism and neon filters.

---

## 📥 Installation & Setup

To explore Neon City locally, follow these simple steps:

1. **Clone the Repository**:
   ```bash
   git clone https://github.com/yourusername/neon-vices.git
   cd neon-vices
   ```

2. **Serve the Game**:
   Since the game uses ES modules, it must be served via a local web server. You can use any static server, for example:
   ```bash
   # Using Python
   python3 -m http.server 8080
   
   # Using Node.js (npx)
   npx serve .
   ```

3. **Launch in Browser**:
   Open `http://localhost:8080` in any modern browser (Chrome, Firefox, or Safari recommended).

---

## ⚙️ Configuration

You can customize the world generation by modifying the constants in `js/world.js`:

- `WORLD_TILES_X` / `WORLD_TILES_Y`: Adjust the size of the procedural city.
- `TILE_SIZE`: Scale the resolution of the urban grid.
- `BUILDING_COLORS`: Define the architectural palette of your city.

---

## 🤝 Fuel the Future

**Neon Vices: Underworld** is an ambitious journey to redefine browser gaming. We are building more than just a game; we are building an engine for the next generation of web-based interactive experiences.

We invite developers, designers, and enthusiasts to join us in this evolution. Your **sponsorship and community partnership** allow us to accelerate development, expand the city's reach, and implement even more ambitious features like multiplayer racing and expanded mission arcs.

To support the vision and stay updated on our progress, please consider:
- **🌟 Starring the Repository**: Help us reach more developers.
- **🚀 Partnering with Us**: Check our [Discussions] for ways to contribute resources and expertise.
- **💡 Shaping the Roadmap**: Join our community and share your ideas for the future of Neon City.

---

## 📜 License

This project is licensed under the MIT License - see the [LICENSE](LICENSE) file for details.

*Disclaimer: This is a purely educational and experimental project intended to showcase browser technology capabilities.*
