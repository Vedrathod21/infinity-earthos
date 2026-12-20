# INFINITY EARTHOS

**The Planet's Digital Brain**  
Cloud Dynasty · Beyond Boundaries. Beyond Time.

## Overview

INFINITY EARTHOS is an AI-powered digital twin of Earth. It continuously monitors and predicts environmental changes, natural disasters, climate risks, water shortages, forest fires, agricultural failures and pollution. Its mission is a unified planetary intelligence system that helps humanity understand and protect Earth.

This repository contains a **verified prototype** (frontend + core logic + unit tests) implementing the Cloud Dynasty design system and Aero Nexus operational concepts (Observe → Model → Predict → Decide → Act → Evolve).

## Features (Prototype)

- Planetary command dashboard with live-style metrics
- Priority multi-severity alerts
- Digital-twin layer cards (atmosphere, hydrosphere, biosphere, fire, anthroposphere, observation fabric)
- Multi-horizon predictive intelligence (7d / 30d / 90d / 1y)
- Scenario / what-if stress cases
- Full Cloud Dynasty visual system (colours, typography, glass surfaces, celestial motion)
- Pure JS core helpers with Node.js unit tests (5/5 passing)

## Quick Start

```bash
# From project root
npm test          # Run unit tests (node:test)
npm start         # Serve the static demo (requires network for npx serve)
```

Or open `public/index.html` directly in a modern browser.

## Structure

```
infinity-earthos/
├── public/
│   ├── index.html      # Application shell
│   ├── styles.css      # Cloud Dynasty design tokens & UI
│   └── app.js          # Dashboard logic + pure helpers
├── tests/
│   └── earthos.test.js # Verified unit tests
├── docs/               # Architecture notes (optional)
├── package.json
└── README.md
```

## Design System

Implements **Cloud Dynasty Architecture**:

| Token            | Value     |
|------------------|-----------|
| Infinite Black   | `#030509` |
| Midnight Navy    | `#080F1D` |
| Dynasty Gold     | `#C8A96B` |
| Cosmic Blue      | `#315D91` |
| Nebula Violet    | `#6550A0` |
| Cloud Silver     | `#D9E0E8` |

Typography: Cormorant Garamond · Instrument Serif · Manrope · Space Grotesk · IBM Plex Mono.

## Library Mapping (Aero Nexus)

Relevant operations & combinations applied:

- **Observe / Geospatial / Satellite** → World state & Earth observation fabric
- **Predict / Forecast** → Multi-horizon climate & hazard forecasts
- **Simulate / Scenario** → Stress & what-if engine
- **Digital Twin** → Multi-layer planetary model
- **C30 Earth Intelligence / C77–C80 Climate & Planetary Twin** concepts

## Verification

```
✔ computes weighted risk score correctly
✔ selects valid forecast horizons and defaults safely
✔ filters only high-severity alerts
✔ returns correct digital-twin layer count
✔ risk score is monotonic with more high alerts
5 tests passed
```

## License

Proprietary — Cloud Dynasty / Infinity Dynasty.  
Prototype for demonstration and architecture validation.
