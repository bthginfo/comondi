# Miniwelten: scenes for the co:mondi design

All pictures of the design are rendered with Blender (`bpy` 5.x) from these scripts, always on a transparent ground.

- `kit.py` materials, mesh builder, planet, light, camera, rendering
- `parts.py` houses, trees, people, robots, train and other small things
- `worlds.py` the four worlds with their places, the train and the railway
- `ride.py` the ride on the home page: `ride.py wide|tall out width height samples [frames]`
- `turntable.py` one turn of a world in 36 pictures: `turntable.py world out [size samples frames step]`; a list such as
  `0,10,18` instead of the step renders only these pictures. The large front view of a world is picture 0 in 1200 px,
  in `renders/front/<world>`
- `scenes.py` single pictures: `scenes.py set out samples [names]`
- `pack.py` WebP files: `pack.py renders public/comondi/miniwelten`, with the folders `wide`, `tall`, `tt/<world>`,
  `front/<world>` and `st` in `renders`

The positions of the places on the worlds (`worlds.py`) and the view of the turntable are repeated in
`src/components/site/comondi/designs/miniwelten/spots.json`. After a new rendering raise `version` in `media.ts`.
