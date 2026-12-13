# Astro World — Tablet Setup Guide (for parents)

Astro World runs as a normal Android app on the tablet. It works **fully offline**;
the only time it talks to the internet is to look for a new game version on Wi-Fi.

## 1. Install the app (about 2 minutes)

1. On the tablet, open the browser (Chrome) in **your** (parent) profile and go to:
   **https://github.com/aaarel/astro-world/releases/latest/download/AstroWorld.apk**
2. The file `AstroWorld.apk` downloads. Tap the download notification to open it.
3. Android asks to **allow installs from this source** ("Install unknown apps") for the browser.
   Tap **Settings → Allow from this source**, then go back and tap **Install**.
4. Tap **Open**. The game starts in landscape, full screen. Done.

> To update the app itself later (rare — only if the wrapper changes), repeat these steps.
> Game content updates arrive automatically, see section 3.

## 2. Add it to the child's profile (Family Link / Kids Space)

- **Family Link:** on your phone open Family Link → child → **Controls → Content restrictions →
  Android apps** (or the "Apps installed" list) → find **Astro World** → allow it.
  Sideloaded apps may also need **"Allow apps from unknown sources"** approved under
  the child's Play Store settings.
- **Google Kids Space:** switch to the kids profile → **Apps → ⋮ → Add apps** → tick **Astro World**.
- Optional: use **Screen pinning** (Settings → Security → App pinning) so the child cannot leave the game.

The game never opens a browser, store, ad or external link — Back and Home are the only ways out,
and Back must be pressed **twice** to quit.

## 3. How updates work

- Every time the game starts on **Wi-Fi**, it quietly checks GitHub Pages for a newer version
  about 4 seconds after launch. If one exists it downloads it in the background, verifies every
  file (SHA-256), and uses it **the next time the game starts**. Nothing interrupts play.
- Mobile data is never used for updates.
- Manual control (parents only): on the **title screen, hold ⚙️ for 2 seconds**. The panel shows the
  installed version and offers **Check & Update** (downloads now and restarts the game) and
  **Rollback** (goes back to the version built into the app, useful if an update misbehaves).
- If the tablet is offline the game simply plays the version it already has.

## 4. Privacy

- No account, no sign-in, no analytics, no ads.
- Progress (stars, unlocked worlds, suits) is stored **only on the tablet**.
- The only network traffic is downloading game files from
  `https://aaarel.github.io/astro-world/` (GitHub Pages) when checking for updates.
- Permissions used: Internet and network state (to detect Wi-Fi). Nothing else.

## Troubleshooting

| Problem | What to do |
|---|---|
| "App not installed" | Uninstall the old Astro World first, then install the new APK. |
| Black screen for several seconds | Normal on first start while the 3D world loads; wait ~10 s. |
| Controller not responding | Pair it in Android Bluetooth settings first, then press any button in the game. |
| Want the old version back | Title screen → hold ⚙️ → **Rollback**. |
