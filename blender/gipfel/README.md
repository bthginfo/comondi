# Gipfel: the mountain model

Scene of the design „Gipfel" (`src/components/site/comondi/designs/gipfel`). Everything is built by script in Blender
5.3 (module `bpy`) and rendered with Cycles on the CPU; no external models or textures.

| File          | Content                                                                             |
| ------------- | ----------------------------------------------------------------------------------- |
| `lib.py`      | materials and small building blocks                                                 |
| `terrain.py`  | the mountain of stacked sheets, water, snow, cut front, plinth and the trail        |
| `goat.py`     | the mountain goat                                                                   |
| `props.py`    | figures, tents, tools, trees, the hut                                               |
| `camps.py`    | the six camps on the trail                                                          |
| `worlds.py`   | the four places of the services and the map                                         |
| `render.py`   | light from morning to alpenglow, cameras of the stills (`STILLS`), ride (`STOPS`)   |
| `pack.py`     | sky behind the stills, crop, WebP in two sizes, `sizes.ts`                          |
| `export.py`   | elevation profile, contour lines and label positions of the map (`terrain-data.ts`) |

```sh
python render.py out/stills still                 # all stills, or: … still berg ziege
python render.py out/ride/large ride large        # 49 pictures 1280 × 800
python render.py out/ride/small ride small        # 49 pictures 660 × 780, own framing for phones
python pack.py still out/stills public/comondi/gipfel src/components/site/comondi/designs/gipfel/sizes.ts
python export.py src/components/site/comondi/designs/gipfel/terrain-data.ts
python pack.py ride out/ride public/comondi/gipfel/aufstieg
```

Finished pictures are skipped, so a render can be stopped and continued. `SAMPLES` and `ZOOM` set quality and size of a
test. After changing pictures of the ride raise `version` in `media.ts`.
