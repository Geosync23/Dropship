# DROPSHIP — one full mission

Isometric, touch-first, physics-driven action prototype. Three.js for rendering, Rapier (WASM) for physics.
The build is a single self-contained `dist/index.html`. One mission, about five minutes.

```
npm install
npm run dev      # local dev server (open on your phone via the network URL)
npm run build    # -> dist/index.html
```
Add `?chase` to the URL to jump straight to the highway chase.

`npx vite build --config vite.styles.config.js` builds the **art style lab** (`styles.html` → `dist-styles/`): one combat vignette
rendered live in six looks (gritty day/night, chunky cel day/dusk, ink & halftone, clay diorama) for choosing a visual direction.
`npx vite build --config vite.styles2.config.js` builds a second page (`styles2.html`) with three separately built directions:
tactical realism, action cartoon and 3D pixel art (`src/lab2/`).
`npx vite build --config vite.soldiers.config.js` builds the soldier design review (`soldiers.html`, `src/lab3/` for skeleton and kit, `src/lab4/sdf.js` for the sculpted bodies).

**`pixel-kit/`** is a separate, self-contained side project: the 3D pixel-art look packaged for reuse, with its own README,
a neon-city demo scene and a prebuilt single-file demo. See `pixel-kit/README.md`.

## The mission
1. **Insertion** – open the bay doors, deploy ropes, fast-rope into the freight yard.
2. **Loading bay** and **storage hall** – two combat rooms, cleared cover to cover.
3. **Records office** – free walk. Read two clues, download the terminal, take the asset from the corner.
4. **Garage** – the alarm trips; fight through to the back door.
5. **Extraction ambush** – a quadruped drone takes the asset and escapes in an armoured truck; the dropship picks you up.
6. **Highway chase** – door gun against the truck and its bikes and jeeps. Tires spin them out, drivers drop them at once;
   the truck is armoured and needs three tires out (or its driver hit through the windscreen slit).
7. **Recovery** – open doors, deploy ropes, descend, secure the package, extract.

Dying restarts the room you fell in (or the chase).

## Controls
- **Double-tap nearby cover** – the trooper bounds to it at once; the only way to move in a fight. One bound is at most 10 m, so you
  work across a room cover to cover. Cover that is farther away, or that hostiles are on, is treated as a target: taps there shoot.
- **Touch and hold (from cover)** – full-auto fire with no lock-on: rounds go to the exact 3D point under your finger.
  The trooper pops over low cover, or slides to the edge of tall cover, and never fires into his own.
- **Elevation is automatic** – you pick the bearing and distance; the rifle pitches onto the exposed part of any hostile on that line,
  re-solved every frame, so a hostile popping up over low cover gets hit instead of the cover.
- **Aim past them** – the line of fire runs from the trooper through your finger. Touch the floor or wall beyond a hostile and, if
  that line crosses them, the shot is placed on the part of them the trooper can see. Your thumb never has to cover the target.
- **Free walk** (bottom right) – tap the ground to move, no shooting. Switches itself on in the objective room and off when you take cover.
- **Rotate view** (top right) – 45° steps; walls between the camera and you are cut away.
- **Dodge** – dive clear, away from the nearest live grenade (or away from the hostiles). Leaves you in the open.
- **Walls beside doorways are cover** on both sides: double-tap the wall, then lean out into the opening to fire.
- **Frag** then tap the ground · **Reload**

## Look
Tactical realism: image-based reflections, a low raking sun with a cool rim light, bloom on hot spots, a cold grade with grain and
vignette, and contact shadows. Contact shadows are on by default with a mouse and off on touch devices; add `?hq` or `?lq` to force.
Soldiers are sculpted once at start-up as single surfaces (`src/lab4/sdf.js`), skinned to the game's ten-bone rig (`src/soldier.js`)
so they animate and ragdoll, with hard kit mounted on the bones.

## Under the hood
- Rooms are built as you reach them and torn down behind you, so only two are ever live (roughly 5,000–8,500 cover pieces at a time)
- Cover is many small hidden pieces under seamless textures; anything no longer connected to the ground falls. Walls are four layers
  deep and dent before they hole; pillars shed layers down to an indestructible rebar core
- Characters are procedurally animated until killed, then become jointed rigid bodies inheriting their motion
- Hostiles only know your last seen or heard position: walls and intact cover block their sight like they block bullets
- Each combat room also has one or two reckless runners: they ignore cover, sprint between spots in the open and spray inaccurately
- Chase vehicles have separate shootable tires, crew and hull; a wrecked vehicle becomes a free rigid body tumbling down the road

## Layout
`src/main.js` loop, intro, camera, input · `src/mission.js` room flow, objective, ambush · `src/chase.js` highway chase + finale · `src/compound.js` rooms · `src/cover.js` destructible chunks + props ·
`src/character.js` rig, animation, ragdoll · `src/enemy.js` AI + squad director · `src/player.js` ·
`src/combat.js` bullets, explosions, grenades · `src/vehicles.js` dropship, truck ·
`src/fx.js` particles/debris/tracers · `src/audio.js` synth audio · `src/nav.js` grid A*

## Tactical entry

Every combat room starts behind a closed door.

- **Stack up**: the action button sends the trooper to the wall beside the door.
- **Plan the breach**: choose Charge (instant, loud, staggers anyone near the door) or Pry bar (two seconds, quiet), toggle a flashbang and a smoke grenade, and tap one of the marked covers inside as your first position.
- **Breach**: the door opens, the grenades go in, and the trooper runs to the cover you picked. Holding fire works on the run, with a much wider spread.
- **Sight**: hostiles only fire at a trooper they can personally see. Walls, intact cover and smoke block sight; gunfire gives them a rough direction only. Hostiles are drawn only while the trooper could see them.

`room.html` (built with `npx vite build -c vite.room.config.js`) is a two-room slice of this in the pixel-textured look.
