# FAST X — 3D Arcade Racing

A responsive 3D arcade circuit and time-trial racing game built with **Three.js**, **Cannon-es**, **Web Audio API**, **React**, and **TypeScript**, packaged for both **Android (Capacitor + PWA)** and desktop browsers.

## Install on Android Phone

### Option A: Direct 1-Tap Install from Chrome (PWA)
1. Open the hosted app URL in **Chrome on Android**.
2. Tap **Install App** in the top-right of the title screen (or Chrome menu `⋮` → **Add to Home screen** / **Install app**).
3. FAST X installs to your home screen with its app icon and runs fullscreen offline.

### Option B: Build a Downloadable `.apk` File
This project includes a configured **Capacitor Android** project (`android/`), `capacitor.config.ts`, and a GitHub Actions workflow (`.github/workflows/android-apk.yml`).

- **Locally (requires Node.js 22+, JDK 21 + Android SDK):**
  ```bash
  npm install
  npm run apk:sync
  cd android && ./gradlew assembleDebug
  # Output: android/app/build/outputs/apk/debug/app-debug.apk
  ```
- **In the Cloud (GitHub Actions):**
  Push this repository to GitHub and run the **Build Android APK** workflow to download `FAST-X-debug-apk` (`app-debug.apk`) directly onto your Android phone.

## Run & Test Locally

```bash
npm install
npm run dev      # Starts dev server on http://localhost:3000
npm run lint     # TypeScript type-check
npm run build    # Production bundle in dist/
npx --yes tsx --test src/game/gameLogic.test.ts
```
