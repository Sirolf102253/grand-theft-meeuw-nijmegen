import bpy
import math
from pathlib import Path

OUT = Path(__file__).resolve().parents[1] / 'assets' / 'models'
OUT.mkdir(parents=True, exist_ok=True)


def C(p):
    return (p[0], -p[2], p[1])


def S(s):
    return (s[0], s[2], s[1])


def linear(v):
    return v / 12.92 if v <= 0.04045 else ((v + 0.055) / 1.055) ** 2.4


def material(name, color, metallic=0.0, roughness=0.65):
    m = bpy.data.materials.new(name)
    rgb = tuple(linear(int(color[i:i + 2], 16) / 255) for i in (0, 2, 4))
    m.diffuse_color = (*rgb, 1)
    m.use_nodes = True
    bsdf = m.node_tree.nodes.get('Principled BSDF')
    bsdf.inputs['Base Color'].default_value = (*rgb, 1)
    bsdf.inputs['Metallic'].default_value = metallic
    bsdf.inputs['Roughness'].default_value = roughness
    return m


def finish(obj, mat, bevel=0.0, smooth=False):
    obj.data.materials.append(mat)
    if bevel:
        mod = obj.modifiers.new('Soft edges', 'BEVEL')
        mod.width = bevel
        mod.segments = 3
        mod.harden_normals = True
        bpy.context.view_layer.objects.active = obj
        bpy.ops.object.modifier_apply(modifier=mod.name)
        normal = obj.modifiers.new('Weighted normals', 'WEIGHTED_NORMAL')
        normal.keep_sharp = True
        bpy.ops.object.modifier_apply(modifier=normal.name)
    if smooth:
        for polygon in obj.data.polygons:
            polygon.use_smooth = True
    return obj


def empty(name, pos=(0, 0, 0), parent=None):
    obj = bpy.data.objects.new(name, None)
    bpy.context.collection.objects.link(obj)
    obj.location = C(pos)
    if parent:
        obj.parent = parent
    return obj


def box(name, center, size, mat, bevel=0.0, parent=None):
    bpy.ops.mesh.primitive_cube_add(size=1, location=C(center))
    obj = bpy.context.object
    obj.name = name
    obj.dimensions = S(size)
    bpy.ops.object.transform_apply(location=False, rotation=False, scale=True)
    if parent:
        obj.parent = parent
    return finish(obj, mat, bevel)


def sphere(name, center, scale, mat, parent=None, segments=16, rings=8):
    bpy.ops.mesh.primitive_uv_sphere_add(segments=segments, ring_count=rings, radius=1, location=C(center))
    obj = bpy.context.object
    obj.name = name
    obj.scale = S(scale)
    bpy.ops.object.transform_apply(location=False, rotation=False, scale=True)
    if parent:
        obj.parent = parent
    return finish(obj, mat, smooth=True)


def cylinder(name, center, radius, depth, mat, axis='y', parent=None, vertices=16, bevel=0.0):
    bpy.ops.mesh.primitive_cylinder_add(vertices=vertices, radius=radius, depth=depth, location=C(center))
    obj = bpy.context.object
    obj.name = name
    if axis == 'x':
        obj.rotation_euler = (0, math.pi / 2, 0)
    elif axis == 'z':
        obj.rotation_euler = (math.pi / 2, 0, 0)
    if parent:
        obj.parent = parent
    return finish(obj, mat, bevel, smooth=True)


def export(name):
    path = OUT / f'{name}.glb'
    bpy.ops.export_scene.gltf(filepath=str(path), export_format='GLB', export_apply=True, export_animations=False)
    print(f'{path}: {path.stat().st_size} bytes', flush=True)


def build_player():
    shirt = material('Shirt', '1e5aa8')
    pants = material('Pants', '172b4d')
    skin = material('Skin', 'e0b08f')
    hair = material('Hair', '2a1d14')
    shoe = material('Shoe', '151a22')
    eye = material('Eye', '20242a')
    root = empty('Player')
    box('Torso', (0, 1.18, 0), (0.46, 0.62, 0.26), shirt, 0.055, root)
    box('Hips', (0, 0.88, 0), (0.42, 0.2, 0.24), pants, 0.04, root)
    cylinder('Neck', (0, 1.48, 0), 0.07, 0.14, skin, parent=root)
    sphere('Head', (0, 1.67, 0), (0.15, 0.17, 0.15), skin, root)
    sphere('Nose', (0, 1.65, 0.145), (0.04, 0.045, 0.045), skin, root, 12, 6)
    for side in (-1, 1):
        sphere(f'Eye{side}', (side * 0.055, 1.70, 0.13), (0.012, 0.015, 0.012), eye, root, 8, 4)
    # the player looks towards +z, so the right side is at -x
    for name, x in [('ArmL', 0.31), ('ArmR', -0.31)]:
        pivot = empty(name, (x, 1.46, 0), root)
        box(f'{name}Sleeve', (0, -0.27, 0), (0.14, 0.54, 0.15), shirt, 0.04, pivot)
        sphere(f'{name}Hand', (0, -0.61, 0), (0.075, 0.09, 0.07), skin, pivot, 12, 6)
    for name, x in [('LegL', 0.11), ('LegR', -0.11)]:
        pivot = empty(name, (x, 0.87, 0), root)
        box(f'{name}Trouser', (0, -0.4, 0), (0.19, 0.78, 0.2), pants, 0.035, pivot)
        box(f'{name}Shoe', (0, -0.82, 0.045), (0.2, 0.14, 0.32), shoe, 0.045, pivot)
    box('HairShort', (0, 1.83, -0.01), (0.3, 0.1, 0.29), hair, 0.04, root)
    long = empty('HairLong', parent=root)
    box('LongTop', (0, 1.83, -0.01), (0.3, 0.1, 0.29), hair, 0.04, long)
    box('LongBack', (0, 1.59, -0.15), (0.31, 0.44, 0.08), hair, 0.035, long)
    for side in (-1, 1):
        box(f'LongSide{side}', (side * 0.17, 1.62, -0.01), (0.06, 0.36, 0.25), hair, 0.025, long)
    pony = empty('HairPonytail', parent=root)
    box('PonyTop', (0, 1.83, -0.01), (0.3, 0.1, 0.29), hair, 0.04, pony)
    sphere('PonyTail', (0, 1.55, -0.23), (0.075, 0.2, 0.075), hair, pony, 12, 6)
    box('PonyTie', (0, 1.76, -0.17), (0.16, 0.07, 0.12), eye, 0.02, pony)
    curly = empty('HairCurly', parent=root)
    for i, (x, y, z) in enumerate([(-0.12, 1.88, 0.08), (0, 1.92, 0.09), (0.12, 1.88, 0.08), (-0.15, 1.83, -0.08), (0.15, 1.83, -0.08), (0, 1.9, -0.13)]):
        sphere(f'Curl{i}', (x, y, z), (0.07, 0.07, 0.07), hair, curly, 10, 5)


def build_car():
    paint = material('Paint', '1e5aa8', 0.35, 0.28)
    dark = material('Dark', '1d2226', 0.15, 0.55)
    glass = material('Glass', '223040', 0.45, 0.16)
    tyre = material('Tyre', '151515', 0.0, 0.85)
    hub = material('Hub', 'aab4bd', 0.75, 0.25)
    head = material('Headlight', 'fff6d8', 0.1, 0.2)
    tail = material('Taillight', 'd01818', 0.1, 0.25)
    green = material('NECGreen', '1d8a3a', 0.25, 0.35)
    black = material('NECBlack', '111111', 0.1, 0.5)
    plate = material('Plate', 'f2d24b', 0.1, 0.4)
    root = empty('Car')
    box('Body', (0, 0.68, 0), (1.82, 0.62, 4.2), paint, 0.16, root)
    box('Chassis', (0, 0.42, 0), (1.84, 0.2, 4.25), dark, 0.07, root)
    box('Hood', (0, 0.96, 1.35), (1.7, 0.2, 1.25), paint, 0.1, root)
    box('Cabin', (0, 1.25, -0.25), (1.55, 0.58, 2.05), glass, 0.17, root)
    box('Roof', (0, 1.57, -0.35), (1.45, 0.1, 1.75), paint, 0.07, root)
    for z in (-2.11, 2.11):
        box(f'Bumper{z}', (0, 0.48, z), (1.78, 0.16, 0.12), hub, 0.04, root)
    box('Grille', (0, 0.67, 2.13), (0.82, 0.2, 0.05), dark, 0.025, root)
    box('FrontPlate', (0, 0.47, 2.19), (0.52, 0.14, 0.025), plate, 0.015, root)
    box('RearPlate', (0, 0.47, -2.19), (0.52, 0.14, 0.025), plate, 0.015, root)
    for side in (-1, 1):
        box(f'Headlight{side}', (side * 0.62, 0.82, 2.12), (0.42, 0.16, 0.06), head, 0.035, root)
        box(f'Taillight{side}', (side * 0.62, 0.82, -2.12), (0.4, 0.14, 0.06), tail, 0.03, root)
        box(f'Mirror{side}', (side * 1.0, 1.25, 0.55), (0.2, 0.12, 0.28), paint, 0.045, root)
        box(f'DoorLine{side}', (side * 0.915, 0.93, -0.2), (0.018, 0.025, 1.8), dark, 0.005, root)
        box(f'Handle{side}', (side * 0.93, 1.04, -0.45), (0.035, 0.04, 0.25), hub, 0.012, root)
    for name, x, z in [('WheelFL', -0.86, 1.35), ('WheelFR', 0.86, 1.35), ('WheelRL', -0.86, -1.3), ('WheelRR', 0.86, -1.3)]:
        pivot = empty(name, (x, 0.34, z), root)
        cylinder(f'{name}Tyre', (0, 0, 0), 0.34, 0.26, tyre, 'x', pivot, 20)
        cylinder(f'{name}Hub', (0, 0, 0), 0.17, 0.275, hub, 'x', pivot, 12, 0.015)
    nec = empty('NEC', parent=root)
    box('NECBody', (0.46, 0.68, 0), (0.92, 0.63, 4.22), green, 0.12, nec)
    box('NECRoof', (0.38, 1.63, -0.35), (0.76, 0.09, 1.77), green, 0.05, nec)
    box('NECStripe', (0, 0.68, 0), (0.12, 0.64, 4.23), black, 0.025, nec)
    box('NECRoofStripe', (0, 1.64, -0.35), (0.12, 0.1, 1.79), black, 0.02, nec)
    box('NECBelt', (0, 0.99, 0), (1.86, 0.08, 4.26), black, 0.025, nec)


bpy.ops.wm.read_factory_settings(use_empty=True)
build_player()
export('player')
bpy.ops.wm.read_factory_settings(use_empty=True)
build_car()
export('car')
