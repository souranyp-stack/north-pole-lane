# The prompts

The prompts from the North Pole Lane tutorial. Copy them, change them, and put your own character in.

Walk the result live: [souranyp-stack.github.io/north-pole-lane](https://souranyp-stack.github.io/north-pole-lane/)

## Ready to copy

### The story prompt

Written for the video, so you have the whole idea in one place. The project itself started with a shorter message and grew
step by step.

```text
It's December, so build me a magical Christmas world I can walk through in 3D. A little boy follows a snowy lane at night with only his lantern, on his way to Santa's house. Every stop hides a surprise that wakes up when he gets close. At the end Santa opens the door, welcomes him in, and gives him a magical snow globe. The globe is a portal: it takes him back in time to the first gate, and every new walk has new secrets to discover, new magic to unlock and more presents to collect. Make it feel like a Christmas movie, with falling snow, warm windows, a cold blue night, and ultra details on texture and material. Self verify until it's perfect.
```

### A picture of your character, made for 3D

Use it in Nano Banana or any image model, then give the picture to Tripo.

```text
Source picture for an image-to-3D model: the front view of your character, full body, in a relaxed A-pose. Plain pure white background, soft even studio light, no cast shadow. Beard and hair as solid shapes, no props and no text.
```

### A forest that stays fast

```text
Use instancing for the trees, with 3 levels of detail.
```

### The starter prompt

Start small, with one character and one place.

```text
Build a small 3D scene in the browser with Three.js, around the character in this file. First use Blender to give it a real height, bring it under 100,000 triangles, and add a skeleton. Then put it in one place, with one warm light and one cold light, and one thing that happens when I get close. Take screenshots from 4 angles, tell me what looks wrong, and fix it before you show me.
```

## The real ones, from the build

As I sent them, typos included. Links and long parts are left out (…).

**The brief for the Christmas festival,** the lines worth copying:

```text
Do not rebuild the project from scratch. First inspect the entire existing codebase. Preserve everything that is already working.
```

```text
Avoid generic cartoonish Christmas decorations, random objects and excessive glowing effects.
```

Claude answered with [a plan in 7 phases](docs/festival-plan.md), and I approved them one at a time.

**The source picture for Santa,** written by Claude for Nano Banana, then Tripo 3.1 with the detailed setting:

```text
Source picture for an image-to-3D model: the FRONT view of Santa Claus, full body, standing in a relaxed A-pose (arms held about 35 degrees out from the body, … hands open …). Plain pure white background, soft even studio light, no cast shadow … beard and hair as sculpted solid masses with strand detail, not wispy.
```

<img src="docs/images/santa-source-picture.jpg" width="260" alt="The source picture for Santa">

**The magic shows:**

```text
add sound and music. Add option of interact with each oject, each time I walk, I want to see a kind of magic show for each spot. … give option to enter to the house and santa give a present and we can open the gitf.
```

**The film:**

```text
… can you create a kind of film cinematic, different angle, camera movement like a real movie … Can the main character can be an ordinary little boy …
```
