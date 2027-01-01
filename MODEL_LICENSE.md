# Five-door off-road SUV

| Asset | Creator and source | License and attribution | Commercial use |
|---|---|---|---|
| `public/model/roxx.glb`, `public/model/roxx-lite.glb` | Original procedural artwork created for this project with [scripts/model.py](scripts/model.py) | Project artwork. No third-party mesh, font, texture or material attribution applies. | No external stock-model license applies. The artwork confers no manufacturer authorization or trademark rights. |

This is an illustrative substitute inspired by the Thar ROXX. Dimensions, styling, details, wheels, colours, cockpit and features are artistic interpretations. Do not rely on the asset for technical or purchasing decisions. Before commercial publication, confirm branding rights and that the representation is suitable for the vehicles offered.

The search included [Sketchfab listings](https://sketchfab.com/tags/mahindra) and a [modified CGTrader model](https://www.cgtrader.com/3d-models/car/suv/2025-thar-roxx-z). No exact model with confirmed rights for this use and public file distribution was established. No third-party vehicle files were used.

## Rebuild both GLBs

Use Python 3.11, [Blender's bpy module](https://pypi.org/project/bpy/4.3.0/) and [gltfpack](https://github.com/zeux/meshoptimizer/tree/master/gltf). The website runs from the included files and requires no Python installation.

```powershell
$tools = Join-Path $env:TEMP "roxx-bpy"
py -3.11 -m venv $tools
& "$tools\Scripts\python.exe" -m pip install bpy==4.3.0 "numpy<2"
npm install --prefix $tools gltfpack@1.3.0
$env:Path = "$tools\node_modules\.bin;" + $env:Path
& "$tools\Scripts\python.exe" scripts/model.py
```

On other platforms use the equivalent virtual environment and run `python scripts/model.py` with gltfpack on PATH. The optional `GLTFPACK` variable overrides the executable. Run the script in a fresh Python process, as it initializes a new Blender scene. Blender may report an unavailable Draco library. Compression uses Meshopt.

The two exports share node names and pivots. Coordinates in the exported scene use metres, +Y up, +Z forward and +X vehicle left. The four wheel pivots rotate about X. Toggle one of the Sport and Trail groups at a time, including the spare. The two front doors pivot about Y. The scene changes the Paint, Glass, LED and Beam materials at runtime.

The regular GLB is 1,388,516 bytes and the reduced GLB is 805,840 bytes. With Sport selected, Three.js loaded 226,958 and 121,568 visible triangles respectively before culling. Both files use quantized, Meshopt-compressed geometry with no embedded bitmap textures. At runtime, [displays.ts](components/scene/displays.ts) draws the illustrative navigation map and instruments once onto a shared mipmapped texture. The map is original artwork and has no routing function. Uses meshoptimizer. Copyright (c) 2016–2026, Arseny Kapoulkine, [MIT license](https://github.com/zeux/meshoptimizer/blob/master/LICENSE.md).

The revised Blender source bakes short-range ambient occlusion into vertex colours with 18 cosine-weighted rays per vertex and includes additional projector geometry. The surface noise, reflected light strips and lens patterns are procedural. No external texture licences are required.
