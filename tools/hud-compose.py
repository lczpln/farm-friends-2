"""Lay a rendered HUD scene (transparent) over the rendered world mock: both drawn by `mlab scene art <id>`."""
import sys
from PIL import Image

world, hud, out = sys.argv[1:4]
base = Image.open(world).convert('RGBA')
base.alpha_composite(Image.open(hud).convert('RGBA'))
base.convert('RGB').save(out)
print(out)
