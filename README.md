# North Ave Bros

A lightweight, offline-ready third-person open world: Georgia Tech and a compressed Metro Atlanta, plus a flight to a compact Bay Area (San Jose, US-101, and San Francisco).

Built with TypeScript, Vite, Three.js, Rapier, a PWA service worker, and Capacitor for iPhone.

## Play

```bash
npm install
npm run dev
```

Open the URL Vite prints (usually `http://localhost:5173`).

Production build:

```bash
npm run build
npm run preview
```

`npm run build` typechecks with `tsc --noEmit` and then bundles. There are no runtime CDN dependencies. Three.js, Rapier’s WASM, textures, and the service worker are all local, so the preview works offline after the first load.

### Desktop (1920×1080)

| Input | Action |
| --- | --- |
| WASD | Move / drive (camera-relative on foot) |
| Mouse | Orbit the third-person camera (click the view to lock the pointer) |
| Left click | Attack with the equipped weapon (fists until you pick something up) |
| E | Enter or exit a Tesla only |
| Q | Interact: talk to an NPC, board a flight, enter a building, pick up a weapon |
| Tab or 1–5 | Cycle or select an unlocked weapon |
| Shift | Sprint |
| Space | Brake while driving |

You start with fists. Glowing pickups around Tech Tower, Clough, Klaus, the library, Duluth, Stanford, SFO, and the Ferry Building unlock the chemical flask, GT wrench, liquid-nitrogen blaster, and flash canister.

### iPhone and touch browsers

The left side is a directional pad. Drag the open center of the screen to orbit the camera. On the right: **FIRE**, **E** (vehicle), and **Q** (interact). The weapon slot sits under the minimap. The page sets `touch-action: none` so the browser does not scroll or zoom the game away.

## Map

The world origin is Tech Tower (`33.7724° N, 84.3948° W`). **+X is east, −Z is north, +Y is up.**

Georgia Tech, West Midtown (including Paloma West Midtown at 800 Marietta St), and Midtown (Tech Square, CODA, the Scheller tower, the GT Hotel) stay on a true local meter grid. Roads include North Ave, Techwood, Ferst, Cherry, Bobby Dodd Way, 5th Street, and 10th Street, with bridges over the I-75/I-85 connector.

Farther districts are pulled inward so a Tesla can cross them the way Los Santos is crossed, without a 30-mile empty highway:

- Downtown Atlanta (Mercedes-Benz Stadium bowl, Centennial Park and the SkyView wheel, the cylindrical Peachtree Plaza tower)
- Hartsfield-Jackson (drivable runways, tower, a parked jet)
- Buckhead
- Druid Hills / Emory
- Duluth’s K-Town strip

A district banner appears when you cross into a new area. The minimap is north-up.

### Airports and the Bay loop

Press **Q** at an airport gate and pick the other airport. ATL, SJC, and SFO each offer the other two. In the Bay Area you can drive SJC and Pavona to Stanford, up US-101 to SFO and San Francisco, across the Golden Gate, back over the Bay Bridge to Berkeley, then south on I-880 through the Tesla Fremont factory to San Jose. **Q** also walks you into Clough, the library, the chemistry lab, H Mart, 인생네컷, the airport terminals, Pavona, the Ferry Building market, and the Tesla showroom. Graphics quality (Low / Medium / High) is in Settings and culls distant chunks to box silhouettes.

San Jose, the US-101 bayshore, and San Francisco live in their own zone, so they are not drawn while you are in Atlanta:

- **SJC** — runway, terminal, jet, palms
- **San Jose / Pavona** — N 1st, E Jackson, Japantown shops, Pavona Apartments
- **US-101 Bayshore** — the highway north along the bay, with a few campus blocks to the west
- **Ferry Building** — arched stone colonnade, clock tower, pier, Bay Bridge silhouette, and the downtown skyline (pyramid and Salesforce tower) with the Golden Gate further northwest
- **Twin Peaks** — two grassy summits, Sutro Tower, and a drivable road up to an overlook

## iPhone app (Mac + Xcode)

Capacitor is configured in `capacitor.config.ts` (`appId`: `edu.gatech.northavebros`, `webDir`: `dist`). On a Mac:

```bash
npm install
npm run build
npx cap add ios
npx cap sync ios
npx cap open ios
```

In Xcode, pick your team and run on an iPhone 17 Pro or the simulator. The web view loads the built PWA from `dist`. You can also install the browser build: open the hosted game in Safari and use Share → Add to Home Screen.

## Your own models

`public/models/manifest.json` lists optional glTF files. Leave a slot `null` to keep the built-in mesh.

```json
{
  "wonho": "wonho.glb",
  "teslaSedan": "tesla-sedan.glb",
  "teslaCyber": "tesla-cyber.glb"
}
```

Drop the files in `public/models/`.

- **Wonho** should face +Z (Mixamo / Blender default) and be roughly human height. Clips named `Idle`, `Walk`, `Run`, and `Throw` are picked up if present. A bone named `RightHand` or `mixamorigRightHand` is used as the throw origin.
- **Teslas** should face +Z (hood toward +Z) and be about 4.7 m long. Name the steer pivots `WheelFL`, `WheelFR`, `WheelRL`, `WheelRR`. Put the spinning mesh as the first child of each pivot.

## Photorealistic 3D Tiles

The default world is fully offline. To stream Google’s photorealistic mesh of the real Georgia Tech origin:

1. Create a Google Maps API key with the **Map Tiles API** enabled.
2. Either set `VITE_GOOGLE_MAPS_API_KEY` in `.env` (see `.env.example`) or open **SETTINGS** in the game, paste the key, and enable the toggle. The key stays in `localStorage` on that device.
3. You can also open `?tiles=1&key=YOUR_KEY` once.

Tiles are anchored to the same Tech Tower lat/lng. They only stream inside the real-scale core (campus, West Midtown, Midtown). When the mesh is up, the stylized core buildings step aside so they do not z-fight; Rapier colliders, Wonho, and the Teslas stay. San Jose and the compressed Atlanta districts always use the built-in art. With no key, the game never requests tiles.

## Scripts

| Script | What it does |
| --- | --- |
| `npm run dev` | Vite dev server |
| `npm run typecheck` | `tsc --noEmit` |
| `npm run build` | Typecheck and production bundle |
| `npm run preview` | Serve `dist` |
