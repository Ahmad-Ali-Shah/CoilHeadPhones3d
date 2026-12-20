# SoundAngels Horizon Pro — Interactive 3D Headphones Showcase

Interactive WebGL / Three.js 3D product experience featuring **6 colorway finishes**, scroll-driven acoustic callouts, and instant zero-reload variant switching.

- **Live Demo:** https://coil-head-phones3d.vercel.app
- **Tech Stack:** Three.js (`0.161.0`), WebGL, GLTF, GSAP ScrollTrigger, HTML5/CSS3

---

## Performance Optimization

- **Mesh Reuse Over Asset Duplication:** Instead of loading 6 separate heavy GLTF meshes (one per colorway), the scene reuses base 3D geometry (`horizon-base` & `horizon-pro`) and mutates materials/colors dynamically in memory.
- **Zero-Fetch Variant Switching:** Switching across all 6 finishes (`Obsidian Black`, `Arctic White`, `Rose Copper`, `Steel Gray`, `Ocean Blue`, `Matte Graphite`) happens instantaneously with **0 additional network requests**.
- **Preloaded Asset Pipeline:** Branded splash loader preloads WebGL scenes and ambient backgrounds cleanly before revealing the interactive 3D carousel.

---

## Project Structure

```text
.
├── index.html                  # Main interactive Three.js / GSAP product showcase
├── serve.py                    # Local static dev server
└── assets/
    ├── models/
    │   ├── horizon-base/       # Base 3D GLTF model & PBR textures
    │   └── horizon-pro/        # Pro 3D GLTF model & PBR textures
    ├── backgrounds/            # Per-finish ambient AVIF backdrops (bg-finish-1..6)
    └── brand/                  # Logos, OG preview & favicons
```

---

## Run Locally

```bash
python3 serve.py
```
