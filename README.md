# AeroLivox - 3D Quadcopter LiDAR Depthcam Simulator

> **Created by Bean Electronics Labs**

An interactive 3D WebGL quadcopter flight simulator built with **React**, **TypeScript**, **Three.js**, and **Tailwind CSS**. It models a guarded quadcopter equipped with a top-mounted **Livox Mid-360 3D LiDAR** and front **Stereo Depth Camera**, flying autonomously through customizable orange racing gates with solid obstacle & perimeter wall collision physics, pre-flight 3D waypoint planning with safe post-gate final landing, constant-altitude manual flight, and a full **ArduPilot Mission Planner AHRS** instrument suite on a clean white studio backdrop.

### Live Simulation Demo

![AeroLivox - 3D Quadcopter LiDAR Depthcam Simulator Demo](docs/simulation-demo.gif)

---

## Screenshots

| Arena Overview & Waypoint Planning | Autonomous LiDAR Gate Flight | Unobstructed Stereo Depth Camera POV |
| :---: | :---: | :---: |
| ![Arena Overview](docs/screenshot-overview.png) | ![Autonomous Gate Flight](docs/screenshot-flight.png) | ![Stereo Depth Camera POV](docs/screenshot-depth-cam.png) |

---

## Key Features

### 1. Custom Guarded Quadcopter & Sensor Payload
- **Airframe Fidelity & Custom Color**: Off-white molded central fuselage (customizable via preset color swatches or a full hex color picker for chassis, deck, camera housing, and motor collars), four carbon arms with gold-tipped dual-blade propellers, four curved EPP foam bumper arcs reinforced with carbon strips, two crossed overhead braided roll-cage arches, dual landing skids, and a rear telemetry antenna mast.
- **Livox Mid-360 3D LiDAR**: Brushed aluminum heatsink housing with a glossy optical dome performing real-time 3D rosette-style raycasting in the arena, rendering live color-coded 3D point clouds (floor cyan, clear emerald, mid-range amber, close-warning red) and laser scan beams.
- **Unobstructed Stereo Depth Camera**: Front-bridge-mounted dual-lens stereo bar positioned ahead of the forward bumper guard so the first-person `Depth Cam` POV is 100% clear of airframe occlusion, paired with a live 8-zone proximity depth feed inside the HUD.

### 2. True Solid Obstacle Physics, Orange Gates & Arena Branding
- **Solid Physical Collisions**: Gate vertical pillars, bottom sills, top crossbars, studio obstacle columns/blocks, and perimeter arena walls act as true physical colliders (`resolveDroneCollisions`) with impact bounce restitution, attitude roll deflection, and an `OBSTACLE HIT` alert in the Mission Planner HUD rather than clipping through geometry.
- **Customizable Arena Course**: Adjust the number of orange racing gates (`1–12` gates) and gate aperture size (`1.5m – 4.0m`) in real time.
- **Gate-Adaptive vs. Cursor Altitude**: Toggle `Gate Height` so the drone automatically climbs or descends to each orange gate's exact center altitude, or switch to `Cursor Alt` (`Shift + Vertical Drag` on the viewport or altitude slider) to fly at a user-defined height.
- **Bean Electronics Labs Branding**: Featured prominently in the **top-left corner** badge and embedded in the **center arena floor medallion**.

### 3. Pre-Flight Waypoint Planning & Safe Final-Waypoint Landing
- **Numbered 3D Waypoints & Individual Removal (`Plan WP`)**: Every waypoint placed on the arena displays a floating numbered badge (`1`, `2`, `3`...). Click anywhere on the arena floor to add waypoints, click any 3D waypoint sphere/badge or use the **`WPn ×`** / **`-1 WP`** controls to remove individual waypoints without clearing the whole plan, adjust per-waypoint altitudes, or click **Auto-Route Gates** to route through all gates.
- **Safe Post-Gate Final Landing (`Land Final WP`)**: Reaching the final waypoint transitions the flight controller from `AUTO` into `LAND`, automatically ensuring the green `H` helipad touchdown spot stays safely clear (`>= 2.9m` / `1.15×` gate width) of every orange gate and studio obstacle before performing a vertical descent and disarming (`LANDED` / `DISARMED`).

### 4. Manual Constant-Altitude Mode (`ALT_HOLD`)
- Fly freely via **Keyboard** (`WASD` / Arrow keys + `Q`/`E` yaw), a connected **USB/Bluetooth Gamepad Controller** (`navigator.getGamepads()`), or the **On-Screen Virtual Stick**.
- Altitude remains locked via the vertical PD altitude-hold controller (`Manual Constant Alt` slider) while pitch, roll, obstacle collisions, and motor PWM outputs respond dynamically.

### 5. ArduPilot Mission Planner AHRS & Clean Demo Mode
- **Primary Flight Display (PFD)**: Live artificial horizon (sky/ground pitch ladder, bank angle arc), scrolling compass heading tape, airspeed and altitude tapes with target bug, `ARMED` / `DISARMED` callouts, flight mode (`GUIDED`, `AUTO`, `ALT_HOLD`, `LAND`), `OBSTACLE HIT` impact warning banner, battery voltage, and gate/waypoint counters.
- **Telemetry & Sensor Tabs**: Six-cell telemetry readout, 4-motor Quad-X PWM bars (`M1–M4`), live 360° Livox polar radar (`LiDAR` tab), and interactive gate/waypoint controls (`Gates & WP` tab).
- **Clean White Studio & Unobstructed Demo (`H`)**: Crisp `#ffffff` environment with collapsible AHRS sidebar and bottom dock. Press **`H`** (or click **Demo (H)**) to hide all toolbars so nothing covers the quadcopter during demonstrations.
- **Bilingual Interface (`EN` / `ID`)**: Instant switching between English and Indonesian across the entire simulator.

---

## Installation & Local Setup

### Prerequisites
- **Node.js** `>= 18.x` (LTS `20.x` or `22.x` recommended)
- **npm** `>= 9.x` (automatically bundled with Node.js)

### 1. Install Node.js & npm (If Not Installed Yet)

First check if Node.js and npm are already available on your machine:
```bash
node -v
npm -v
```
If either command is not found or your Node.js version is below `18.x`, install **Node.js LTS** (which includes `npm`) for your operating system:

- **Windows**
  1. Download the **LTS** `.msi` installer from [https://nodejs.org](https://nodejs.org) and run it (keep the default **npm package manager** and **Add to PATH** options checked).
  2. Or install via **winget** in PowerShell / Command Prompt:
     ```powershell
     winget install OpenJS.NodeJS.LTS
     ```
  3. Restart your terminal and verify with `node -v` and `npm -v`.

- **macOS**
  1. Download the **LTS** `.pkg` installer from [https://nodejs.org](https://nodejs.org), or install using **Homebrew**:
     ```bash
     brew install node@22
     ```
  2. Verify installation with `node -v` and `npm -v`.

- **Linux (Ubuntu / Debian)**
  Install **Node.js 22 LTS** & `npm` using `nvm` (recommended) or NodeSource:
  ```bash
  # Option A: Using nvm (recommended)
  curl -o- https://raw.githubusercontent.com/nvm-sh/nvm/v0.40.1/install.sh | bash
  source ~/.bashrc
  nvm install --lts
  nvm use --lts

  # Option B: Using apt + NodeSource
  curl -fsSL https://deb.nodesource.com/setup_22.x | sudo -E bash -
  sudo apt-get install -y nodejs
  ```
  Verify installation:
  ```bash
  node -v && npm -v
  ```

### 2. Clone & Install Dependencies
```bash
git clone <your-repository-url>
cd <repository-folder>
npm install
```

### 3. Run the Development Server
```bash
npm run dev
```
Open [http://localhost:3000](http://localhost:3000) in a WebGL2-capable browser (Chrome, Edge, Firefox, or Safari).

> **Tip**: Append `?autostart=1` to the URL (e.g., `http://localhost:3000/?autostart=1`) to launch directly into autonomous LiDAR gate-navigation mode.

### 4. Type-Check & Production Build
```bash
# Run TypeScript type checks
npm run lint

# Build production bundle into dist/
npm run build

# Preview the production build locally
npm run preview
```

### 5. Run Flight Physics Unit Tests
The flight physics, solid obstacle & wall collision resolution, safe landing clearance math, LiDAR avoidance, gate plane-crossing detection, and manual constant-altitude hold logic are decoupled in `src/sim/flightLogic.ts` and covered by Node unit tests:
```bash
npx tsx --test src/sim/flightLogic.test.ts
```

---

## Controls Reference

| Action | Input |
| :--- | :--- |
| **Place Waypoint** *(Plan WP mode)* | Left-click arena floor |
| **Delete Single Waypoint** | Click 3D waypoint sphere/badge, click `WPn ×`, or click `-1 WP` |
| **Adjust Cursor Altitude** | `Shift + Drag` vertically on viewport, or use the Altitude slider |
| **Manual Forward / Backward / Strafe** | `W` `S` `A` `D` or Arrow Keys (`↑` `↓` `←` `→`) |
| **Manual Yaw Left / Right** | `Q` / `E` |
| **Gamepad / Controller** *(Manual mode)* | Left Stick X: Yaw · Right Stick X/Y: Strafe & Pitch |
| **Orbit / Pan / Zoom** *(Orbit camera)* | Left-drag / Right-drag / Scroll wheel |
| **Toggle Clean Demo View** | Press `H` (or click **Demo (H)**) |
| **Switch Camera Angle** | **Chase** · **Orbit** · **Depth Cam** · **Top Plan** |
| **Switch Language** | Click **EN / ID** toggle in the bottom dock |

---

## Project Structure

```text
├── docs/
│   ├── screenshot-depth-cam.png   # Unobstructed stereo depth camera screenshot
│   ├── screenshot-flight.png      # Mid-flight autonomous gate traversal screenshot
│   ├── screenshot-overview.png    # Arena overview & Bean Electronics Labs branding
│   └── simulation-demo.gif        # Captured live simulation demo GIF
├── public/assets/aistudio/        # Local drone reference & Bean Electronics Labs logo
├── src/
│   ├── components/
│   │   ├── AhrsHud.tsx            # ArduPilot Mission Planner AHRS PFD, LiDAR radar & mission panel
│   │   ├── ControlDock.tsx        # Single-row bottom control dock & manual joystick overlay
│   │   └── DroneViewport.tsx      # Three.js WebGL scene, Livox raycaster, camera presets & loop
│   ├── i18n/
│   │   └── translations.ts        # English (en) & Indonesian (id) localization strings
│   ├── sim/
│   │   ├── arenaBuilder.ts        # Orange gates, perimeter walls, obstacles, waypoints & H pad
│   │   ├── droneModel.ts          # Procedural guarded quadcopter rig with Livox & depth bar
│   │   ├── flightLogic.ts         # 6-DOF physics, solid collisions, safe landing & LiDAR nav
│   │   ├── flightLogic.test.ts    # Unit tests for flight physics, collisions & landing safety
│   │   ├── textures.ts            # Procedural CanvasTextures (grid, foam, brushed metal, gate)
│   │   └── types.ts               # Shared TypeScript simulation & telemetry interfaces
│   ├── App.tsx                    # Top-level simulator orchestration & corner lab branding
│   └── main.tsx                   # React application entry point
├── index.html
├── package.json
└── vite.config.ts
```

---

## License

Apache-2.0 — Built by **Bean Electronics Labs**.

