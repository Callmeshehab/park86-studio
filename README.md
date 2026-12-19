<div align="center">

<img src="public/logo.svg" alt="Park86 Studio Logo" width="96" height="96" />

# Park86 Studio

### Interactive Intel 8086 Hardware Co-Simulator, Live `emu8086` Bridge & Step-by-Step Problem Solver

[![Live Demo](https://img.shields.io/badge/Live_Demo-Vercel-000000?style=for-the-badge&logo=vercel&logoColor=white)](https://park86-studio.vercel.app)
[![React 18](https://img.shields.io/badge/React-18-61DAFB?style=for-the-badge&logo=react&logoColor=111)](https://react.dev)
[![TypeScript](https://img.shields.io/badge/TypeScript-5-3178C6?style=for-the-badge&logo=typescript&logoColor=white)](https://www.typescriptlang.org)
[![Intel 8086](https://img.shields.io/badge/Architecture-Intel_8086-7CC4FA?style=for-the-badge)](https://en.wikipedia.org/wiki/Intel_8086)
[![Python Stdlib](https://img.shields.io/badge/Bridge-Zero--Dep_Python_3-7BE3B5?style=for-the-badge&logo=python&logoColor=111)](bridge/bridge.py)
[![License: MIT](https://img.shields.io/badge/License-MIT-FDE08D?style=for-the-badge)](LICENSE)

*An artistic, hand-drawn engineering chalkboard studio for learning Intel 8086 Assembly, simulating real-time I/O peripherals, bridging directly with Windows `emu8086.exe`, and exporting LaTeX-formatted A4 microprocessor solution sheets.*

</div>

---

## Preview

<p align="center">
  <img src="docs/screenshot-chalkboard.png" alt="Park86 Studio Chalkboard 8086 Simulator" width="100%" />
</p>

<details>
<summary><strong>More Visuals: Hand-Drawn 74ALS138 Decoder & Chalkboard Design System</strong></summary>

<p align="center">
  <img src="docs/screenshot-decoder.jpg" alt="74ALS138 Hand-Drawn Chalk Decoder" width="100%" />
</p>
<p align="center">
  <img src="docs/design-sheet.png" alt="Park86 Studio Chalkboard Design System & Pip-86 Mascot" width="100%" />
</p>

</details>

---

## Why Park86 Studio?

Most 8086 microprocessor tools feel stuck in 1995. **Park86 Studio** turns classic x86 computer architecture into a living, interactive **engineering chalkboard**:

- **Built-In Cycle-Accurate Virtual 8086 CPU & Assembler**: Edit and run `.COM` (`ORG 100h`) 8086 Assembly right in the browser with syntax highlighting, live register/flag animations (`AX–DX`, `SI/DI/SP/IP`, `CF/PF/AF/ZF/SF/OF`), real `SS:SP` LIFO stack tracing (`PUSH`/`POP`/`CALL`/`RET`), and `INT 21h` console output.
- **Interactive Chalkboard Smart Parking Stage**: 8 isometric bays (`2.5m × 5.0m` engineering dimension ticks), progressive chalk-drawing vehicles, traffic signal (`Port 04h`), stepper-motor barrier gate (`Port 07h`, `ROL BL, 1`), thermal exhaust fan synced to CPU clock frequency (`1–30 Hz`), and a mini chalkboard 7-segment counter (`Port C7h`).
- **Autonomous Chalkboard Mascot (`Pip-86`)**: A 60 fps procedural hand-sketched traffic engineer who monitors signals, yields to moving vehicles, inspects parked bays with an open two-page engineering notebook, and leaves subtle dashed chalk footsteps.
- **Hand-Drawn 74ALS138 3-to-8 I/O Address Decoder**: Interactive binary breakdown (`A7–A0`), `CBA = A5 A4 A3` select pins, enables (`G1`, `G2A'`, `G2B'`), and active-low `Y0'–Y7'` outputs with both `Stable Lock` and `Live 20Hz` inspection modes.
- **Zero-Dependency Windows `emu8086.exe` Two-Way Bridge (50 Hz)**: Pure Python 3 standard-library RFC 6455 WebSocket server (`bridge/bridge.py`) — **no `pip install` needed**. Automatically locates `emu8086.exe` across the Windows Registry, `PATH`, and all drives (`C:`, `D:`, `E:`, ...), reads `EMUPORT` from `emu8086.ini`, and syncs all I/O ports in real time via Win32 shared file I/O (`FILE_SHARE_READ | WRITE | DELETE`).
- **6-Module 8086 Problem Solver & A4 Vector PDF Builder**: Step-by-step KaTeX derivations for:
  1. **Real-Mode Addressing** (`PA = Segment × 16 + Offset`)
  2. **Protected-Mode Selectors & Descriptors** (`Index`, `TI`, `RPL`, `G=0` Byte & `G=1` 4KB Page Granularity)
  3. **8-Bit / 16-Bit ALU Flags & Signed Overflow** (`CF`, `PF`, `AF`, `ZF`, `SF`, `OF`)
  4. **Shift & Rotate Bitwise Tracer** (`SHL`, `SHR`, `SAR`, `ROL`, `ROR`, `NOT`, `NEG`)
  5. **Stack `PUSH` / `POP` & Little-Endian `SS:SP` Tracer**
  6. **74ALS138 I/O Port Decoder & Memory Address Line Calculator** (`n = log₂(Bytes)`)
  - Fully customizable Institution, Course, Instructor, and Student metadata — export clean **A4 Vector PDFs** or standalone offline **.HTML solution sheets**.
- **Optional Frameless Desktop App Mode**: Launch via `launcher/launch_park86.pyw` for an instant standalone app window with auto-started `emu8086` bridge.

---

## Hardware I/O Port Map (8086 Bus Protocol)

| Port (Hex) | Port (Dec) | Direction | Device / Register | Encoding |
| :---: | :---: | :---: | :--- | :--- |
| `04h` | `4` | `OUT` | Traffic Light Signal | `04h` Green · `02h` Yellow · `01h` Red |
| `07h` | `7` | `OUT` / `IN` | Stepper Motor Gate | Lower 4 bits coil rotation (`01h → 02h → 04h → 08h` via `ROL BL, 1`) |
| `7Dh` | `125` | `IN` | Thermometer Sensor | Ambient garage temperature in °C (`≥ 40°C` triggers cooling fan) |
| `7Fh` | `127` | `OUT` | Heater Control | Kept `00h` (OFF) during thermal exhaust operation |
| `82h` | `130` | `OUT` | Status & Exhaust Fan | `Bit0`: Fan ON · `Bit1`: Heat Alert · `Bit2`: Full · `Bit3`: Emergency |
| `83h` | `131` | `IN` / `OUT` | Two-Way Dashboard Pulse | `01h`: Car Entry · `02h`: Car Exit · `04h`: Emergency (ACK cleared to `00h`) |
| `C7h–C8h` | `199–200` | `OUT` | 16-Bit 7-Segment Display | Little-Endian free bay count (`0` to `8`) |

---

## Quick Start

### 1. Run in Browser (All Platforms)
```bash
git clone https://github.com/Callmeshehab/park86-studio.git
cd park86-studio
npm install
npm run dev
```
Open `http://localhost:5173` — the built-in Virtual 8086 CPU boots `smart_parking.asm` immediately with zero extra setup.

### 2. Live Two-Way Sync with Windows `emu8086.exe` (Zero `pip` Packages!)
```bash
python bridge/bridge.py
```
1. In Park86 Studio, click **Run in emu8086** (saves `asm/smart_parking.asm` and auto-launches your installed `emu8086.exe` from any drive).
2. Inside `emu8086`, click **Emulate** → set **step delay = `0 ms`** → click **Run**.
3. Every click in Park86 Studio (`Car Entry`, `Car Exit`, bay taps, temperature slider, `Emergency`) syncs two-way at **50 Hz** with `emu8086`'s virtual `LED_Display`, `Traffic_Lights`, `Stepper_Motor`, and `Thermometer`!

### 3. Build Production Bundle / Standalone Desktop Window
```bash
npm run build
# Optional Windows frameless desktop app (auto-starts bridge):
pythonw launcher/launch_park86.pyw
```

---

## Project Structure

```text
park86-studio/
├── asm/
│   └── smart_parking.asm       # Optimized 8086 COM Assembly (emu8086 + Virtual CPU)
├── bridge/
│   └── bridge.py               # Zero-dep Python 3 RFC 6455 WebSocket + Win32 shared I/O bridge
├── launcher/
│   └── launch_park86.pyw       # Frameless desktop app launcher
├── public/
│   └── logo.svg                # Hand-drawn pastel chalk brand emblem
└── src/
    ├── engine/                 # 8086 Assembler, Virtual 8086 CPU, presets, bridge client
    ├── solvers/                # 6 pure TypeScript microprocessor solvers (KaTeX)
    └── components/
        ├── parking/            # ChalkStage, Pip86Agent, AssemblyIDE, CpuStackPanel, Decoder74138
        └── solver/             # SolverWorkspace, AcademicPaper (A4 PDF), SystemLogicView, Guide
```

---

## Tech Stack

- **Frontend:** React 18, TypeScript 5, Vite 6, Tailwind CSS 3, Framer Motion, KaTeX, Lucide Icons
- **Bridge & Desktop Runtime:** Pure Python 3 standard library (`asyncio`, `ctypes` Win32 API, `winreg`, `http.server`)
- **Typography:** Chalkduster / Fredericka the Great, Patrick Hand, Kalam, JetBrains Mono

---

## About & Author

Created by **Shehab Ahmed Fouad** ([@Callmeshehab](https://github.com/Callmeshehab)).

Park86 Studio originally began as a university microprocessor engineering project focused on bridging Intel 8086 Assembly programming with interactive hardware visualization and academic problem solving, and was refactored into this general-purpose open-source template so computer engineering students and educators everywhere can explore, fork, and customize it freely.

If you find **Park86 Studio** helpful for studying or teaching computer architecture, consider giving the repository a **Star**!
