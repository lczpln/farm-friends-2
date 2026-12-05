"""Lay rendered scenes together (all drawn by `mlab scene art <id>`).

Landscape test:  hud-compose.py --world mundo.png --hud hud.png --out tela.png
Portrait test:   hud-compose.py --ground chao.png --things coisas.png --world-pixel 6 --edge 140 --hud hud.png --out tela.png

--world-pixel is how many screen px one world art px takes (the camera zoom; the HUD stays at PIXEL). The world
scenes are rendered at PIXEL, read back as art px and drawn again at that size, so every art px stays a square. --edge is where the map's north-west edge crosses
x = 0, in world art px: the iso edge rises 1 px per 2 px to the right (y = edge - x / 2), and the ground above it is
the void past the map (black). Things are laid over the void, as the game draws them.
"""
import argparse
from PIL import Image

PIXEL = 4            # screen px per art px
VOID = (0, 0, 0, 255)
EDGE_SLOPE = 0.5     # iso 2:1


def zoomed(path, world_pixel):
    im = Image.open(path).convert('RGBA')
    if world_pixel == PIXEL:
        return im
    art = im.resize((im.width // PIXEL, im.height // PIXEL), Image.NEAREST)
    return art.resize((art.width * world_pixel, art.height * world_pixel), Image.NEAREST)


def cut_map_edge(ground, edge, world_pixel):
    """Paint the ground above the map's north-west edge black, in whole world art pixels."""
    px = ground.load()
    cell = world_pixel
    for Y in range(ground.height // cell):
        for X in range(ground.width // cell):
            if Y + 0.5 < edge - (X + 0.5) * EDGE_SLOPE:
                for y in range(Y * cell, (Y + 1) * cell):
                    for x in range(X * cell, (X + 1) * cell):
                        px[x, y] = VOID
    return ground


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument('--world')
    ap.add_argument('--ground')
    ap.add_argument('--things')
    ap.add_argument('--world-pixel', type=int, default=PIXEL)
    ap.add_argument('--edge', type=float)
    ap.add_argument('--hud', required=True)
    ap.add_argument('--out', required=True)
    a = ap.parse_args()
    base = zoomed(a.world or a.ground, a.world_pixel)
    if a.edge is not None:
        base = cut_map_edge(base, a.edge, a.world_pixel)
    if a.things:
        base.alpha_composite(zoomed(a.things, a.world_pixel))
    base.alpha_composite(Image.open(a.hud).convert('RGBA'))
    base.convert('RGB').save(a.out)
    print(a.out)


if __name__ == '__main__':
    main()
