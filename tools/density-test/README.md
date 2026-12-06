# Density comparisons

Lucas asked (2026-12-06) whether the assets lacked detail because of the pixel density; the art project then moved to
density 2 (art/projeto.json `settings.density`: ground tile 64x32 art px, icons 32 px, the same size on the screen).
These tools lay two projects of different density side by side at the same screen size.

- `shots.ts <mlab.mjs> <project> <out dir> <spec,...>` renders assets at their screen size.
- `pair.ts <mlab.mjs> <dir atual> <dir 2x> <out.png> <names>` lays "atual" over "2x".
- The drawn materials at density 2 are written by `tools/materials/drawn-materials.ts`; the item generators
  (`tools/item-art/`) draw at the project's density on their own (painter `Canvas`, `ART_DENSITY` in tools/lib/paths).
- Results and the cost note: /mnt/project-files/densidade-2x/ (project files).
