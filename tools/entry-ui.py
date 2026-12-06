"""Write the screen scenes of the entry screens' widgets (title, login, character and farm creation) from one table.

Each widget is its own screen scene (a material panel drawn once at the widget's exact size, so planks and paper keep
their grain instead of being stretched by a 9-slice), exported by asset-atelier as `cenas/<id>.png`. The game reads
the size from the picture itself, so this table is the one place the sizes live. HUD direction A: wood for buttons and
frames (`painel-tabua`, the house's wall planks), paper for what is read (`papel`), dark wood slots (`encaixe`).

usage: python3 tools/entry-ui.py && node ../asset-atelier/mlab.mjs scene art <id>
"""
import json
from pathlib import Path

PX = 4  # screen px per art px (art/projeto.json pixel)
WOOD, PAPER, SLOT = 'painel-tabua', 'papel', 'encaixe'

# id: (label, material, preset, width, height) in art px
WIDGETS = {
    'ui-botao': ('Botão de tábua', WOOD, 'HUD', 120, 22),
    'ui-botao-papel': ('Botão de papel', PAPER, 'Etiqueta', 120, 18),
    'ui-bolha': ('Botão redondo (setas)', WOOD, 'Bolha', 20, 20),
    'ui-faixa': ('Faixa de título', WOOD, 'HUD', 144, 18),
    'ui-painel': ('Painel de papel (opções)', PAPER, 'Etiqueta', 168, 148),
    'ui-dialogo': ('Caixa de fala', PAPER, 'Etiqueta', 172, 60),
    'ui-escritura': ('Escritura do sítio', PAPER, 'Etiqueta', 168, 124),
    'ui-campo': ('Campo de texto', SLOT, None, 140, 18),
    'ui-barra': ('Moldura da barra de carregar', SLOT, None, 124, 10),
    'ui-cartao': ('Moldura do cartão de bioma', WOOD, 'HUD', 156, 108),
    'ui-nota': ('Nota do bioma (lado bom e desafio)', PAPER, 'Etiqueta', 156, 62),
}

ROOT = Path(__file__).resolve().parent.parent
SCENES = ROOT / 'art' / 'scenes'


def scene(widget_id: str, label: str, material: str, preset: str | None, w: int, h: int) -> dict:
    background = {'material': material}
    if preset:
        background['preset'] = preset
    return {
        'id': widget_id,
        'label': f'Entrada: {label}',
        'mode': 'screen',
        'size': [w * PX, h * PX],
        'layers': ['fundo'],
        'background': background,
        'items': [],
    }


if __name__ == '__main__':
    for widget_id, (label, material, preset, w, h) in WIDGETS.items():
        path = SCENES / f'{widget_id}.json'
        path.write_text(json.dumps(scene(widget_id, label, material, preset, w, h), ensure_ascii=False, indent=1) + '\n')
        print(path.relative_to(ROOT))
