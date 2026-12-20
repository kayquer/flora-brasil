"""Converte os fundos gerados (PNG 1536x1024, horizonte a 60%) em WebP.

Corta o chão de baixo (a cena 3D cobre essa parte) e mantém 78% de cima,
o que deixa o horizonte a 76,75% da imagem cortada (HORIZONTE em lab/brasil.js).
Os PNG originais ficam em arte/fundos-png/ (fora do git).

uso: py -3 scripts/fundos.py
"""
import pathlib, shutil
from PIL import Image

raiz = pathlib.Path(__file__).resolve().parent.parent
lab = raiz / 'lab' / 'fundos'
orig = raiz / 'arte' / 'fundos-png'
orig.mkdir(parents=True, exist_ok=True)
for png in sorted(lab.glob('*.png')):
    shutil.move(str(png), orig / png.name)
for png in sorted(orig.glob('*.png')):
    alvo = lab / (png.stem + '.webp')
    if alvo.exists() and alvo.stat().st_mtime > png.stat().st_mtime:
        continue
    im = Image.open(png).convert('RGB')
    w, h = im.size
    im = im.crop((0, 0, w, round(h * .78))).resize((1536, round(1536 * h * .78 / w)), Image.LANCZOS)
    im.save(alvo, 'WEBP', quality=80, method=6)
    print(alvo.name, alvo.stat().st_size // 1024, 'KB')
