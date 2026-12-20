# Vitrine do pacote low poly no Blender (headless):
#   blender -b --factory-startup --python scripts/vitrine_blender.py -- \
#     --pasta dist-glb --grupo caatinga --saida dist-glb/vitrine-caatinga.png [--sufixo v1] [--largura 1920]
# Importa os GLB do grupo (ou de todos), alinha em fileiras por altura e
# renderiza com EEVEE, sol e fundo claro, no estilo dos kits low poly.
import bpy, sys, os, math, glob, argparse
from mathutils import Vector

argv = sys.argv[sys.argv.index('--') + 1:] if '--' in sys.argv else []
ap = argparse.ArgumentParser()
ap.add_argument('--pasta', default='dist-glb')
ap.add_argument('--grupo', default=None)
ap.add_argument('--sufixo', default='v1')
ap.add_argument('--saida', default='dist-glb/vitrine.png')
ap.add_argument('--largura', type=int, default=1920)
ap.add_argument('--altura', type=int, default=1080)
ap.add_argument('--por-fileira', type=int, default=0)
ap.add_argument('--normalizar', action='store_true', help='mesma altura para todos (ficha de catálogo)')
a = ap.parse_args(argv)

bpy.ops.wm.read_factory_settings(use_empty=True)
scene = bpy.context.scene

padrao = os.path.join(a.pasta, a.grupo or '*', '*_' + a.sufixo + '.glb')
arquivos = sorted(glob.glob(padrao))
if not arquivos:
    raise SystemExit('nenhum GLB em ' + padrao)

objs = []
for f in arquivos:
    antes = set(scene.objects)
    bpy.ops.import_scene.gltf(filepath=f)
    novos = [o for o in scene.objects if o not in antes and o.type == 'MESH']
    objs.extend(novos)

if a.normalizar:
    # A raiz do GLB está em y=0: escalar pelo objeto mantém o pé no chão.
    # Maior dimensão = 1, como nos outros kits low poly.
    for o in objs:
        m = max(o.dimensions)
        if m > 0:
            o.scale = o.scale * (1.0 / m)
    bpy.context.view_layer.update()

# Ordena por altura e distribui em fileiras com largura proporcional.
objs.sort(key=lambda o: o.dimensions.z)
n = len(objs)
por = a.por_fileira or max(1, round(math.sqrt(n * 1.8)))
fileiras = [objs[i:i + por] for i in range(0, n, por)]
fileiras_n = list(fileiras)
z_fileira = 0.0
maior = 0.0
largura_total = 0.0
if a.normalizar:
    # Grade fixa: cada modelo numa célula de 1,25.
    cel = 1.25
    for fi, fileira in enumerate(fileiras):
        for i, o in enumerate(fileira):
            o.location = Vector(((i - (len(fileira) - 1) / 2) * cel, fi * cel * 1.35, 0))
    largura_total = por * cel
    z_fileira = len(fileiras) * cel * 1.35
    maior = 1.0
    fileiras = []
for fi, fileira in enumerate(fileiras):
    x = 0.0
    prof = max(max(o.dimensions.x, o.dimensions.y) for o in fileira)
    for o in fileira:
        w = max(o.dimensions.x, o.dimensions.y, o.dimensions.z * .35) * 1.15
        o.location = Vector((x + w / 2, z_fileira, 0))
        x += w
        maior = max(maior, o.dimensions.z)
    largura_total = max(largura_total, x)
    for o in fileira:
        o.location.x -= x / 2
    z_fileira += prof * 1.3 + 0.5

# Chão, luz e mundo.
bpy.ops.mesh.primitive_plane_add(size=1, location=(0, z_fileira / 2, 0))
chao = bpy.context.object
chao.scale = (largura_total * 3 + 20, z_fileira * 3 + 20, 1)
mat = bpy.data.materials.new('chao')
mat.use_nodes = True
bsdf = next(n for n in mat.node_tree.nodes if n.type == 'BSDF_PRINCIPLED')
bsdf.inputs['Base Color'].default_value = (0.24, 0.15, 0.08, 1)
bsdf.inputs['Roughness'].default_value = 1
chao.data.materials.append(mat)

bpy.ops.object.light_add(type='SUN', rotation=(math.radians(50), math.radians(10), math.radians(35)))
sol = bpy.context.object
sol.data.energy = 3.2
sol.data.angle = math.radians(4)
world = bpy.data.worlds.new('mundo')
scene.world = world
world.use_nodes = True
bg = next(n for n in world.node_tree.nodes if n.type == 'BACKGROUND')
bg.inputs['Color'].default_value = (0.78, 0.86, 0.9, 1)
bg.inputs['Strength'].default_value = 0.9

# Câmera ortográfica oblíqua enquadrando tudo.
bpy.ops.object.camera_add()
cam = bpy.context.object
scene.camera = cam
cam.data.type = 'ORTHO'
centro = Vector((0, z_fileira / 2 - 0.3, maior * .35))
cam.rotation_euler = (math.radians(55 if a.normalizar and len(fileiras_n) > 2 else 68), 0, 0)
dirc = cam.rotation_euler.to_matrix() @ Vector((0, 0, 1))
cam.location = centro + dirc * (largura_total + z_fileira + maior) * 2
aspecto = a.largura / a.altura
cam.data.ortho_scale = max(largura_total * 1.08, (z_fileira * .45 + maior) * 1.15 * aspecto)
cam.data.clip_end = 10000

scene.render.resolution_x = a.largura
scene.render.resolution_y = a.altura
for engine in ('BLENDER_EEVEE_NEXT', 'BLENDER_EEVEE'):
    try:
        scene.render.engine = engine
        break
    except TypeError:
        continue
try:
    scene.eevee.taa_render_samples = 32
except AttributeError:
    pass
scene.view_settings.view_transform = 'Standard'
scene.render.filepath = os.path.abspath(a.saida)
bpy.ops.render.render(write_still=True)
print('VITRINE', scene.render.filepath, n, 'modelos')
