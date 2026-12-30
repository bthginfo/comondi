# Kugelbahn

Bilder des Entwurfs „Kugelbahn“, komplett aus Python gebaut (Blender als Modul `bpy`, Cycles auf der CPU). Es gibt
keine .blend-Dateien und keine fremden Modelle oder Texturen.

| Datei        | Aufgabe                                                                                      |
| ------------ | -------------------------------------------------------------------------------------------- |
| `lib.py`     | Werkstoffe (Lack, Holz, Acryl, Metall), Grundformen, Licht, Kamera, Ebenen mit Schatten      |
| `parts.py`   | Bauteile der Bahn mit dem Weg der Kugeln: Start, vier Stationen, Ziel, Halt, Rinnen, Kacheln |
| `render.py`  | rendert ein Bauteil in einem Durchgang (`final`, `rest`, `cover`, `beam`, `off`, `tile`)     |
| `closeup.py` | Nahaufnahmen der Stationen und Szenen für die Beiträge                                       |
| `export.py`  | macht aus den Durchgängen die WebP-Dateien und `parts.json` (Weg, Verdeckungen, Maße)        |

```bash
export KB_OUT=/tmp/kugelbahn            # Zwischenstände, nicht im Repository
python render.py schleife final 1200 28 # Bauteil ohne Kugeln, freigestellt
python render.py schleife cover 1200 12 # was vor den Kugeln liegt, dazu der Weg als JSON
python render.py schleife rest 1200 28  # die zwei Kugeln im Standbild
python closeup.py schleife "$KB_OUT/nahgross-schleife.png" 1000 900 14
KB_TEIL=bogen KB_TURN=1 KB_TAG=b1 python render.py teil tile 400 24
KB_WALL="#ed62b9" KB_TAG=0 python render.py kugeln final 1280 48
python export.py schleife               # ohne Namen: alle vorhandenen Bauteile
```

Benötigt `bpy`, `numpy`, `Pillow` und `OpenEXR`. Die Kugeln rollen auf der Website auf dem Weg aus `parts.json`; ändert
sich ein Bauteil, müssen `final`, `cover` und `rest` neu gerendert werden, damit Bild und Weg zueinander passen.
