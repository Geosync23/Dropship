# DROPSHIP — combat prototype

Isometric, touch-first, real-time cover shooter test module. Three.js for rendering, Rapier (WASM) for physics.
The build is a single self-contained `dist/index.html`.

```
npm install
npm run dev      # local dev server (open on your phone via the network URL)
npm run build    # -> dist/index.html
```

## Controls
Combat movement is cover to cover only; there is no free movement in a firefight (free movement is reserved for non-combat sequences).
- **Double-tap a piece of cover**, then press the **Move to cover** button that appears – the trooper runs there and locks in.
  Works from the landing spot and from any cover. A single tap never moves you.
- **Touch and hold (from cover)** – full-auto fire with no lock-on: rounds go to the exact 3D point under your finger and follow it
  as you drag. A quick tap squeezes off a short burst. Holding on another piece of cover shoots it; only a double-tap offers the move.
- **Frag** then tap the ground – throw a grenade · **Reload** – reload early
- Intro: Open bay doors → Deploy ropes → Descend

## What's in the module
- Dropship insertion into a loading yard, then an assault on a warehouse: four hostiles working the floor, four more through the east shutter
- Cover is what a warehouse has: thick structural pillars that shed concrete in layers down to an indestructible rebar core, pallet racking (crouch behind floor stock, fire through the gap under the first
  shelf), palletised sacks and cartons, forklifts, generator sets, conveyors. About 6,800 small hidden pieces under seamless textures;
  anything no longer connected to the ground through intact neighbours falls
- The building's masonry walls are four layers deep: fire leaves dents that deepen before a hole ever opens
- Hitscan bullets are raycast against the real geometry, so cover only protects while it physically exists
- Characters are procedurally animated until killed, then every body part becomes a jointed rigid body that inherits its
  animated velocity (shot mid-stride = limp body carrying its momentum)
- Squad AI tuned for a slower firefight: they hold a line in front of you (never beside or behind), one at a time breaks cover to
  shift position, pushes are rare, bursts are telegraphed with a laser, and a grenade only comes if you camp one spot
- Explosive barrels, synthesized audio, hit-stop, screen shake

## Layout
`src/main.js` game loop, intro, waves, camera, input · `src/cover.js` destructible chunks + props ·
`src/character.js` rig, animation, ragdoll · `src/enemy.js` AI + squad director · `src/player.js` ·
`src/combat.js` bullets, explosions, grenades · `src/vehicles.js` dropship · `src/warehouse.js` yard, warehouse + level ·
`src/fx.js` particles/debris/tracers · `src/audio.js` synth audio · `src/nav.js` grid A*
