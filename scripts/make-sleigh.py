"""Generates public/models/sleigh.glb: an original low-poly Santa sleigh with 8 reindeer + Rudolph.
Nose points toward +X (glTF), Y up. Run: pip install trimesh numpy && python3 scripts/make-sleigh.py"""
import numpy as np, trimesh
from trimesh.transformations import rotation_matrix as rot, translation_matrix as tr

scene = trimesh.Scene()
def col(m, rgb):
    m.visual.vertex_colors = np.tile(np.array(list(rgb) + [255], dtype=np.uint8), (len(m.vertices), 1)); return m
def add(m, rgb, name=None): scene.add_geometry(col(m, rgb), node_name=name)
def box(c, e, rgb, rz=0):
    m = trimesh.creation.box(extents=e)
    if rz: m.apply_transform(rot(np.radians(rz), [0, 0, 1]))
    m.apply_translation(c); add(m, rgb)
def cyl(p0, p1, r, rgb):
    add(trimesh.creation.cylinder(radius=r, segment=[p0, p1], sections=10), rgb)
def ell(c, s, rgb):
    m = trimesh.creation.icosphere(subdivisions=2, radius=1.0); m.apply_scale(s); m.apply_translation(c); add(m, rgb)
def cone(base, direction, r, h, rgb):
    m = trimesh.creation.cone(radius=r, height=h, sections=12)
    d = np.array(direction, float); d /= np.linalg.norm(d)
    m.apply_transform(trimesh.geometry.align_vectors([0, 0, 1], d)); m.apply_translation(base); add(m, rgb)

RED = (200, 16, 46); GOLD = (212, 175, 55); BROWN = (122, 78, 40); TAN = (205, 176, 128); WHITE = (245, 245, 245); SKIN = (240, 190, 160); DARK = (40, 30, 28); NOSE = (255, 40, 40)

# --- sleigh body ---
box([-1.0, 0.55, 0], [3.4, 0.22, 1.7], RED)
for z in (-0.82, 0.82): box([-1.0, 1.0, z], [3.4, 0.75, 0.12], RED); box([-1.0, 1.4, z], [3.5, 0.08, 0.16], GOLD)
box([-2.7, 1.45, 0], [0.22, 1.5, 1.7], RED); box([-2.7, 2.25, 0], [0.3, 0.1, 1.8], GOLD)
cyl([0.75, 1.05, -0.8], [0.75, 1.05, 0.8], 0.36, GOLD)
box([0.35, 0.85, 0], [0.9, 0.18, 1.7], RED, rz=35)
for z in (-0.62, 0.62):
    box([-1.0, 0.12, z], [4.6, 0.12, 0.12], GOLD); box([1.45, 0.42, z], [0.9, 0.12, 0.12], GOLD, rz=40)
    for x in (-2.4, -1.0, 0.4): box([x, 0.33, z], [0.1, 0.4, 0.1], GOLD)
# --- Santa ---
cyl([-1.3, 1.2, 0], [-1.3, 2.0, 0], 0.46, RED); box([-1.3, 1.5, 0], [0.9, 0.1, 0.9], DARK)
ell([-1.3, 2.35, 0], [0.3, 0.3, 0.3], SKIN); ell([-1.15, 2.2, 0], [0.22, 0.26, 0.28], WHITE)
cone([-1.3, 2.55, 0], [-0.35, 1, 0], 0.32, 0.75, RED); ell([-1.62, 3.3, 0], [0.12, 0.12, 0.12], WHITE)
cyl([-1.0, 1.9, -0.4], [-0.3, 1.55, -0.55], 0.1, RED); cyl([-1.0, 1.9, 0.4], [-0.3, 1.55, 0.55], 0.1, RED)
ell([-2.1, 1.75, 0], [0.75, 0.85, 0.75], (150, 40, 40)); ell([-2.1, 2.55, 0], [0.15, 0.12, 0.15], GOLD)
ell([-1.6, 1.55, 0.45], [0.3, 0.3, 0.3], (30, 140, 80)); ell([-1.6, 1.55, -0.45], [0.28, 0.28, 0.28], (60, 100, 200))

def reindeer(x, z, rudolph=False, phase=0.0):
    s = 1.0
    ell([x, 1.7, z], [0.95, 0.5, 0.4], BROWN); ell([x + 0.15, 1.55, z], [0.7, 0.3, 0.32], TAN)
    for dx, front in ((-0.6, 0), (0.6, 1)):
        for dz in (-0.2, 0.2):
            sw = np.sin(phase + (0 if front else np.pi)) * 0.35
            cyl([x + dx, 1.35, z + dz], [x + dx + sw, 0.1, z + dz], 0.075, BROWN)
    cyl([x + 0.75, 1.9, z], [x + 1.15, 2.55, z], 0.14, BROWN)
    ell([x + 1.35, 2.65, z], [0.36, 0.22, 0.22], BROWN); ell([x + 1.68, 2.58, z], [0.14, 0.12, 0.12], NOSE if rudolph else DARK)
    for dz in (-0.17, 0.17):
        cone([x + 1.25, 2.82, z + dz], [-0.2, 0.4, dz * 3], 0.07, 0.3, BROWN)
        cyl([x + 1.2, 2.8, z + dz], [x + 1.0, 3.45, z + dz * 2.2], 0.03, TAN)
        cyl([x + 1.05, 3.2, z + dz * 1.8], [x + 1.35, 3.55, z + dz * 2.4], 0.025, TAN)
        cyl([x + 1.0, 3.0, z + dz * 1.6], [x + 0.75, 3.35, z + dz * 2.2], 0.025, TAN)
    cyl([x - 0.95, 1.8, z], [x - 1.15, 1.45, z], 0.05, BROWN)

xs = [4.2, 6.9, 9.6, 12.3]
for i, x in enumerate(xs):
    for z in (-0.95, 0.95): reindeer(x, z, phase=i * 0.9 + (0 if z < 0 else 1.2))
reindeer(15.0, 0.0, rudolph=True, phase=0.4)
for z in (-0.55, 0.55): cyl([1.6, 1.75, z], [14.2, 1.85, z * 0.5], 0.035, GOLD)
cyl([14.2, 1.85, 0], [15.0, 1.85, 0], 0.035, GOLD)
for x in xs: cyl([x, 1.8, -0.95], [x, 1.8, 0.95], 0.03, GOLD)

# centre the model so the sleigh+team sit around the origin
b = scene.bounds; scene.apply_translation([-(b[0][0] + b[1][0]) / 2, -b[0][1], 0])
scene.export("public/models/sleigh.glb")
print("wrote public/models/sleigh.glb", scene.bounds.round(1).tolist())
