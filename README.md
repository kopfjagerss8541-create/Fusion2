# Fusion Airborne Mission Planner v36 (with Weather Operations)

Complete, ready-to-upload GitHub Pages repository combining **Fusion AMP Elite** (airborne mission planning, Cesium 3D globe, offline map caching, KMZ/KML export, landing ellipses, HAHO corridors) with **WeatherLab Weather Operations** modules (`wx.js`, `wx3d*.js`, and local bundled Leaflet).

## Deploy to a New GitHub Pages Repo
1. Create a new public or private GitHub repository.
2. Upload **all files and folders** from this zip directly into the repository root (`index.html`, `sw.js`, `manifest.json`, `wx*`, `vendor/`).
3. Go to **Settings -> Pages -> Deploy from a branch -> `main` / `/ (root)` -> Save**.
4. Open your GitHub Pages URL and tap **Add to Home Screen** on iPhone/Android for offline PWA use.

## What's Included
- **Wx Ops Map Bar:** Toggle **Radar** (live RainViewer), **Clouds**, **Precip**, and **Temp** overlays across the entire map.
- **Full Weather Operations Panel:** Houses Weather Center, 3D Weather (`wx3d*.js`), Weather Maps, Alerts, Models, and Specialized tabs.
- **Dual 3D Views:** Cesium 3D globe for airborne `HARP / PRP / OP / DIP` flight paths, plus WeatherLab `wx3d` modules for 3D weather terrain/clouds/motion.
- **Local Bundled Leaflet:** No CDN required for Leaflet core JS/CSS/images.
