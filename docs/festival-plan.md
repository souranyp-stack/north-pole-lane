# North Pole Lane — Christmas Festival: overview and plan

Phase 1 of the festival brief: what the project is today, what of the brief already exists, and how the remaining phases will be built. Written 1 December 2026.

## 1. How the project works

| Part | Where | What it does |
|---|---|---|
| Boot and build | `index.html`, `src/main.js` | Three.js r170 from `node_modules` via an import map, no bundler. `main.js` builds the world top to bottom with `await` steps and a status line ("Planting the forest…"). It then bakes the still parts into a few merged meshes and compiles the shaders. |
| Journey and camera | `main.js` (`placeCamera`), `terrain.js` | Scroll drives `prog` 0→1. The lane covers 0→0.8 (`laneOf`) along a Catmull-Rom curve 156 m long; the walk indoors covers 0.8→1 (`inOf`). Per-station **glances** lean the view toward each attraction as you pass. The pointer turns the head (±30°) with parallax. |
| The carried lantern | `lantern.js`, overlay scene | The lantern you hold is drawn in its own pass. Its beam (the pointer) drives everything that reacts. |
| Reactions | `react.js` (`Reactor`) | Each reactive item has a level that rises while the beam is on it and falls after. Shows "boost" levels. |
| Shows | `shows.js`, `festival.js` | A station has a lane position `u`, a lead distance, `play()` (particles, flashes, sounds), an `anim()` and a duration. It plays once when you walk into its zone, re-arms only after you leave (no frame-by-frame retriggering), and can be clicked. The train uses its own state machine (arrive → stopped → depart). |
| Particles and lights | `magic.js`, light pool in `main.js` | One GPU particle system (closed-form flights) and two flash lights. The scene's many lamps share a pool of 6 real lights, reassigned each frame. |
| Characters and models | `characters.js`, `santa.js`, `elf.js`, `creatures.js`, `assets/*.glb` | Tripo 3.1 models made on Fil, prepared in Blender (`tools/blender`). Santa and the elves run the original pose code on an invisible joint rig copied onto their bones. The reindeer use `boneRig`. The forest fir, train and machine are static models. Code-built fallbacks remain. |
| World | `terrain.js`, `sky.js`, `forest.js`, `tree.js`, `props*.js`, `workshop.js`, `interior.js`, `queen.js`, `flyer.js`, `pinewood/*` | Snow ground with footprints and light pools; sky with aurora; instanced fir forest at three levels; stations; Santa's workshop and living room; Snow Queen; Santa's flying sleigh; the PINEWOOD snow-globe village. |
| Sound | `audio.js` | Everything synthesized with Web Audio: an original waltz, ambience, footsteps, fire and a cue per show. It is off until the Sound button is pressed. The film renderer replays the same cues offline. |
| Tools | `shots.mjs`, `perf.mjs`, `gpuprof.mjs`, `tools/*` | Headless, muted review renders; frame timing; GPU cost per group; the 4K film; load checks; the Blender pipeline. |

Frame time today: about 17–43 ms at 1440×900, depending on position (measured 1 Dec, on a busy machine).

## 2. The brief against what exists

| Brief | Status |
|---|---|
| Entrance with opening gates | Exists (gate swings open, show). Could become a festival gatehouse like the reference picture. |
| Forest path, lanterns, elves, living room, reindeer pen, bridge, snow globe, tree, presents, mailbox, cookie station | Exist. The forest, elves, Santa and reindeer are now sculpted models. |
| Village houses | Only the workshop, and the PINEWOOD village inside the globe. **Gap.** |
| A. Toy factory | Partly: the present machine (model) with a conveyor show. Needs a wooden factory shed, working elves and gears. |
| B. Train station | Done: loop, platform, sign, lamps; arrive → brake → steam and bell → depart. Still to add: a station hut with lit windows. |
| C. Gingerbread wonderland | Only a gingerbread man on a bench. **New.** |
| D. Ice rink | One skater on the frozen stream. Extend into a lantern-ringed rink. |
| E. Choir | **New.** |
| F. Wish tree | **New.** |
| G. Grand tree finale | The great tree has a show. Upgrade it into the finale. |
| Flying sleigh | Done: model Santa seated, four galloping model reindeer, Rudolph's red nose, gold trail, a smooth loop that follows you, bells by distance. Still to add: a scripted pass for the finale. |
| Cinematic framing on shows | Glances exist. Add a show-driven camera assist. |
| Per-zone sound | Cues per show exist. Add zone music beds with crossfades. |

## 3. Constraints that shape the plan

- **Room on the lane.** Stations sit every 10–20 m along 156 m. Five new attractions need about 60–80 m more. Two options:
  - (a) Lengthen the lane by about 45% and re-space the stations along it. This is cleanest, but it touches every station position, the film shot list and the review cameras.
  - (b) Fit the new attractions into the existing gaps and clearings: rink at the stream, choir beside the lamps, wish tree between the gifts and the sleigh, gingerbread after the gate, factory around the present machine. Cheaper, but tighter.
- **Performance.** Every new model must be instanced or use levels of detail. New lights go in the pool. Each new attraction gets a GPU budget of about 1.5 ms when on screen, checked with `gpuprof.mjs` after each phase.
- **Credits.** Models come from Fil (picture plus Tripo 3.1, about 54 credits each). Meshy has been unavailable on Fil (provider-side balance).

## 4. Phases

| Phase | Work | New models (approx. credits) |
|---|---|---|
| 2. Existing journey | Show-driven camera assist: frames the attraction, then returns smoothly. Zone music beds with crossfades. A festival gatehouse entrance in the spirit of the reference picture. Lane spacing per the decision above. Check every existing show still plays. | Gatehouse (about 54) |
| 3. Toy factory, train station | A wooden factory shed (code-built timber and glass, warm windows) around the present machine. Two elves at benches with work poses, turning gears, a second conveyor of toys. Show: lights on, belts run, toys wrapped. Station hut with lit windows. | Toy set or none (0–54) |
| 4. Gingerbread, ice rink | A gingerbread house with icing roofs and lit windows, plus gingerbread characters. Show: windows light, candy animates, magical snowfall. The rink: lanterns, benches, three skaters (elf model) with synchronised spins and faint trails. | House, character (about 108) |
| 5. Choir, wish tree | A stage with lights, a tree behind, a choir of caroling characters (one model, instanced, rigged for sway and mouth/head motion). An original arrangement of a public-domain carol, synthesized. Wish tree: code-built tree with glowing ornaments and paper wish cards that float up. | Caroler (about 54) |
| 6. Sleigh and grand finale | The great tree lights from bottom to top, snow intensifies, particles, and the sleigh flies a scripted pass across the sky on cue. | None |
| 7. Test | Every show, transition, sound and interaction. Perf at every station. The 4K film re-rendered. | — |

After each phase: review renders and a perf comparison against the previous commit, then a commit.

Model credits in all: about 216–270, asked for phase by phase.
