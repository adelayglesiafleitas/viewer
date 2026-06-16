# lalivingston — 3D Viewer

Interactive WebGL 3D model viewer built for [lalivingston studio](https://www.lalivingston.com).  
Load, inspect and present 3D assets with full PBR material controls and texture map support.

---

## Features

- **Formats**: GLB, GLTF, OBJ, STL  
- **PBR Materials**: Metalness, Roughness, Base color, Emissive  
- **Texture Maps**: Albedo, Normal, Roughness, Metallic, AO, Emissive, Displacement, Alpha  
- **UV Tiling**: Repeat & offset controls  
- **View modes**: Solid, Wireframe, Normals  
- **Lighting**: Ambient, Directional, Fill — 4 environment presets  
- **Camera**: Orbit, Pan, Zoom, Front/Top presets, Frame to fit  
- **Scene**: Grid, Shadows, Auto-rotate  
- **Screenshot**: Export PNG render  
- No backend required — runs entirely in the browser

---

## Project structure

```
lvl-3d-viewer/
├── public/
│   ├── index.html          ← Entry point
│   ├── css/
│   │   └── style.css       ← All styles
│   ├── js/
│   │   ├── viewer.js       ← Scene, loaders, camera, controls
│   │   └── textures.js     ← Texture map system
│   ├── libs/               ← Bundled Three.js (no CDN dependency)
│   │   ├── three.min.js
│   │   ├── OrbitControls.js
│   │   ├── GLTFLoader.js
│   │   ├── OBJLoader.js
│   │   └── STLLoader.js
│   └── assets/             ← Place demo models or thumbnails here
├── vercel.json             ← Vercel deployment config
└── README.md
```

---

## Deploy to Vercel

### Option A — Vercel CLI

```bash
npm i -g vercel
cd lvl-3d-viewer
vercel
```

Follow the prompts. On first deploy Vercel will ask for project name and scope.

### Option B — GitHub + Vercel dashboard

1. Push this repo to GitHub:
   ```bash
   cd lvl-3d-viewer
   git init
   git add .
   git commit -m "feat: initial LVL 3D Viewer"
   git branch -M main
   git remote add origin https://github.com/YOUR_USER/lvl-3d-viewer.git
   git push -u origin main
   ```

2. Go to [vercel.com/new](https://vercel.com/new)  
3. Import the GitHub repository  
4. **Framework Preset** → select **Other**  
5. **Root Directory** → leave as `/` (vercel.json handles routing)  
6. Click **Deploy** — done ✓

Every `git push` to `main` will trigger an automatic redeploy.

---

## Local development

No build step needed — open directly in browser:

```bash
# Option 1: Python built-in server
cd lvl-3d-viewer
python3 -m http.server 3000 --directory public
# Open http://localhost:3000

# Option 2: Node http-server
npx http-server public -p 3000 -c-1
# Open http://localhost:3000
```

---

## Keyboard shortcuts

| Key | Action |
|-----|--------|
| `F` | Frame model to fit |
| `R` | Reset camera |
| `S` | Save screenshot (PNG) |

---

## Tech

- [Three.js r128](https://threejs.org) — WebGL renderer  
- Vanilla HTML / CSS / JS — zero framework dependencies  
- Static deployment — works on Vercel, Netlify, GitHub Pages

---

© lalivingston studio
