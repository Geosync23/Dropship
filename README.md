# DROPSHIP — combat prototype

Isometric, touch-first, real-time cover shooter test module. Three.js for rendering, Rapier (WASM) for physics.
The build is a single self-contained `dist/index.html`.

```
npm install
npm run dev      # local dev server (open on your phone via the network URL)
npm run build    # -> dist/index.html
```

## Controls
- **Tap cover** – run to it and lock in (auto-crouch; the game picks the side that shields you from the most hostiles, biased to where you tapped)
- **Tap a hostile** – pop out and fire a burst · **hold** for full auto · tap red barrels to shoot them
- **Tap / drag on the ground** – move in the open
- **While locked in cover** – every tap shoots (snaps to the nearest hostile, otherwise fires at the tapped spot); **long-press** (~0.5 s, a ring fills) on ground or another cover piece to relocate, or use the **Leave cover / Take cover** button
- **Frag** then tap the ground – throw a grenade · **Reload** – reload early
- Intro: Open bay doors → Deploy ropes → Descend

## What's in the module
- Dropship fly-in with four vertical ducted turbines, bay doors, six verlet ropes, rotor wash that shoves loose debris
- Cover is built from ~3,800 small hidden pieces under seamless rest-space textures: bullets punch holes, pieces knock loose as rubble,
  and anything no longer connected to the ground through intact neighbours falls. The cars are one-cell-thick voxel shells with glass, lights and wheels
- Hitscan bullets are raycast against the real geometry, so cover only protects while it physically exists
- Characters are procedurally animated until killed, then every body part becomes a jointed rigid body that inherits its
  animated velocity (shot mid-stride = limp body carrying its momentum)
- Enemy squad AI: cover scoring against the player's line of sight, fire tokens (some shoot while others move),
  suppression, flankers, advances, relocation when cover fails, grenades to flush a camping player
- Two APC waves, explosive barrels, synthesized audio, hit-stop, screen shake

## Layout
`src/main.js` game loop, intro, waves, camera, input · `src/cover.js` destructible chunks + props ·
`src/character.js` rig, animation, ragdoll · `src/enemy.js` AI + squad director · `src/player.js` ·
`src/combat.js` bullets, explosions, grenades · `src/vehicles.js` dropship + APC · `src/env.js` city + level ·
`src/fx.js` particles/debris/tracers · `src/audio.js` synth audio · `src/nav.js` grid A*
