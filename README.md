# North Pole Lane

A walkable 3D Christmas village in the browser. You walk up a snowy lane at night with a lantern, every stop wakes up
when you get there, and at the end Santa opens his door and gives you a present. Inside it is a snow globe with the whole
lane in it, and it takes you back to the gate where you started.

Built with Claude Code (Claude Opus 5.5), Nano Banana, Tripo, Blender and Three.js.

## ▶ Walk it live

**[souranyp-stack.github.io/north-pole-lane](https://souranyp-stack.github.io/north-pole-lane/)**

Best on a computer with a recent Chrome, Edge or Safari; the village takes a moment to load. Sound is off until you press
the **Sound** button. If it runs slowly, add [`?q=0.6&dpr=1`](https://souranyp-stack.github.io/north-pole-lane/?q=0.6&dpr=1).

![The boy arriving at Santa's house](docs/images/arrive.jpg)

<p>
  <img src="docs/images/rink.jpg" width="32.5%" alt="The ice rink">
  <img src="docs/images/choir.jpg" width="32.5%" alt="The elf choir">
  <img src="docs/images/train.jpg" width="32.5%" alt="The North Pole Express">
</p>

## Controls

| | |
| --- | --- |
| **Scroll** | walk up the lane, and through Santa's door at the end |
| **Move the mouse** | look around and aim the lantern; things react when the light finds them |
| **Click** | play a stop's show again, take the present, open it |
| **Attractions** (top left) | glide to any stop |
| **Sound** (top right) | music and sound, off by default |

## How it was made

The prompts from the video are in **[PROMPTS.md](PROMPTS.md)**. There are five steps:

1. **The prompt:** the story first, then what good looks like, then "self verify".
2. **The character:** one clean A-pose picture from Nano Banana, turned into a 3D model by Tripo 3.1.
3. **Blender, run by Claude:** Santa goes from about 1.5 million triangles and 49 MB to 90,000 triangles and under 4 MB,
   and gets 21 bones (`tools/blender/normalize.py` and `rig.py`).
4. **The world in Three.js:** a forest drawn from one tree at three levels of detail, six real lamps shared by the whole
   village, and one show in every place.
5. **The film:** every shot is a few lines of text (`tools/shots/cinema.mjs`), drawn one exact 60th of a second at a time.

## Run it yourself

```bash
npm install
npm run dev
```

Then open http://localhost:5181/. `npm run build` makes the static site in `dist/`. Every push to `main` builds it and
publishes the live demo on GitHub Pages (`.github/workflows/pages.yml`).

## What's inside

- `src/main.js`: builds the world, the walk and the camera
- `src/terrain.js`, `sky.js`, `mountains.js`, `forest.js`, `tree.js`: the land, the night and the trees
- `src/characters.js`, `santa.js`, `elf.js`, `creatures.js`: the rigged models and how they move
- `src/shows.js`, `festival.js`, `magic.js`, `market.js`, `wonder.js`: the stops and their shows
- `src/interior.js`, `livingroom.js`, `gift.js`: Santa's house, the present and the snow globe
- `src/audio.js`, `carol.js`: the music and every sound, made in code
- `assets/`: the 3D models, ready for the web
- `tools/blender/`: the scripts that size, lighten and rig a Tripo model
- `tools/film.mjs`, `tools/shots/`: the film, frame by frame. `tools/*-test.mjs` check the walk, the shows and the ending
- `docs/festival-plan.md`: the plan Claude wrote for the big change, in 7 phases

To prepare your own character, put a model from Tripo through the two Blender scripts:

```bash
Blender -b --factory-startup -P tools/blender/normalize.py -- raw.glb norm.glb views 1.84 90000
Blender -b --factory-startup -P tools/blender/rig.py -- norm.glb tools/blender/santa_joints.json santa.glb
```

`normalize.py` gives it a real height in metres, stands it on the ground and lowers the triangles. The joints in the
`*_joints.json` files are measured from the front and side pictures it makes.
