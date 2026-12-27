"""
Builds the SkyNetics drone in Blender and exports blender/drone.glb (npm run model then packs it for the site).

    blender --background --python blender/build_drone.py

1 unit = 100 mm. Blender axes: -Y is the nose, +Z is up. In three.js the nose is +Z, up is +Y.
Every part the website can move is one empty (its name is the id used in src/data/parts.js)
with one mesh per material below it. The boards follow their real footprints; the airframe
is illustrative, because the real frame's dimensions are not documented in the repo.
"""
import math
import os
import sys

import bpy
import bmesh
from mathutils import Matrix, Vector

HERE = os.path.dirname(os.path.abspath(__file__))
OUT = os.path.join(HERE, "drone.glb")
BLEND = os.path.join(HERE, "drone.blend")

bpy.ops.wm.read_factory_settings(use_empty=True)
scene = bpy.context.scene

# ── Materials ────────────────────────────────────────────────────
MATS = {
    # name: (rgb linear, metallic, roughness)
    "carbon": ((0.018, 0.020, 0.024), 0.35, 0.42),
    "alu": ((0.62, 0.64, 0.67), 1.0, 0.28),
    "steel": ((0.36, 0.37, 0.39), 1.0, 0.35),
    "black": ((0.012, 0.012, 0.014), 0.0, 0.55),
    "rubber": ((0.02, 0.02, 0.022), 0.0, 0.9),
    "orange": ((0.95, 0.20, 0.012), 0.1, 0.4),
    "pcb_green": ((0.012, 0.115, 0.045), 0.1, 0.45),
    "pcb_black": ((0.014, 0.017, 0.022), 0.15, 0.4),
    "pcb_purple": ((0.085, 0.022, 0.16), 0.1, 0.45),
    "pcb_blue": ((0.010, 0.050, 0.17), 0.1, 0.45),
    "gold": ((0.85, 0.52, 0.16), 1.0, 0.3),
    "copper": ((0.72, 0.27, 0.10), 1.0, 0.35),
    "chip": ((0.022, 0.023, 0.026), 0.2, 0.35),
    "white": ((0.72, 0.73, 0.74), 0.0, 0.5),
    "lens": ((0.01, 0.014, 0.03), 0.6, 0.06),
    "prop": ((0.035, 0.038, 0.044), 0.0, 0.32),
    "label": ((0.45, 0.47, 0.50), 0.0, 0.5),
}
for name, (rgb, metal, rough) in MATS.items():
    m = bpy.data.materials.new(name)
    m.use_nodes = True
    b = m.node_tree.nodes["Principled BSDF"]
    b.inputs["Base Color"].default_value = (*rgb, 1)
    b.inputs["Metallic"].default_value = metal
    b.inputs["Roughness"].default_value = rough


# ── Part builder: collects geometry per material ─────────────────
class Part:
    def __init__(self):
        self.bms = {}

    def _bm(self, mat):
        return self.bms.setdefault(mat, bmesh.new())

    def _merge(self, mat, tmp, m, bevel=0.0, seg=2):
        if bevel:
            edges = [e for e in tmp.edges if len(e.link_faces) == 2
                     and e.calc_face_angle(0) > math.radians(40)]
            bmesh.ops.bevel(tmp, geom=edges, offset=bevel, segments=seg,
                            affect="EDGES", profile=0.6, clamp_overlap=True)
        tmp.transform(m)
        me = bpy.data.meshes.new("tmp")
        tmp.to_mesh(me)
        tmp.free()
        self._bm(mat).from_mesh(me)
        bpy.data.meshes.remove(me)

    def box(self, mat, size, at=(0, 0, 0), rot=None, bevel=0.012, seg=2):
        t = bmesh.new()
        bmesh.ops.create_cube(t, size=1)
        t.transform(Matrix.Diagonal((*size, 1)))
        self._merge(mat, t, Matrix.Translation(at) @ (rot or Matrix()), min(bevel, min(size) * 0.45), seg)

    def cyl(self, mat, r, h, at=(0, 0, 0), rot=None, r2=None, n=32, bevel=0.0, caps=True):
        t = bmesh.new()
        bmesh.ops.create_cone(t, cap_ends=caps, segments=n, radius1=r, radius2=r if r2 is None else r2, depth=h)
        self._merge(mat, t, Matrix.Translation(at) @ (rot or Matrix()), bevel)

    def ring(self, mat, r_out, r_in, h, at=(0, 0, 0), rot=None, n=40, a0=0.0, a1=2 * math.pi, bevel=0.0):
        t = bmesh.new()
        full = abs((a1 - a0) - 2 * math.pi) < 1e-6
        k = n if full else n + 1
        rows = []
        for i in range(k):
            a = a0 + (a1 - a0) * i / n
            c, s = math.cos(a), math.sin(a)
            rows.append([t.verts.new((r * c, r * s, z)) for r, z in
                         ((r_out, -h / 2), (r_out, h / 2), (r_in, h / 2), (r_in, -h / 2))])
        for i in range(n):
            p, q = rows[i], rows[(i + 1) % k]
            for j in range(4):
                t.faces.new((p[j], q[j], q[(j + 1) % 4], p[(j + 1) % 4]))
        if not full:
            t.faces.new(rows[0])
            t.faces.new(list(reversed(rows[-1])))
        bmesh.ops.recalc_face_normals(t, faces=t.faces)
        self._merge(mat, t, Matrix.Translation(at) @ (rot or Matrix()), bevel)

    def plate(self, mat, pts, h, holes=(), at=(0, 0, 0), bevel=0.01):
        """Flat plate from an outline with cut-outs (each a list of points)."""
        t = bmesh.new()
        edges = []
        for loop in [pts, *holes]:
            vs = [t.verts.new((x, y, 0)) for x, y in loop]
            edges += [t.edges.new((vs[i], vs[(i + 1) % len(vs)])) for i in range(len(vs))]
        bmesh.ops.triangle_fill(t, edges=edges, use_beauty=True, use_dissolve=False)
        bmesh.ops.dissolve_limit(t, angle_limit=0.01, verts=t.verts, edges=t.edges)
        r = bmesh.ops.extrude_face_region(t, geom=list(t.faces))
        bmesh.ops.translate(t, vec=(0, 0, h), verts=[v for v in r["geom"] if isinstance(v, bmesh.types.BMVert)])
        bmesh.ops.recalc_face_normals(t, faces=t.faces)
        self._merge(mat, t, Matrix.Translation(at), bevel, 1)

    def tube(self, mat, pts, r, n=10):
        """Round tube along a smoothed polyline (wires, coax)."""
        P = [Vector(p) for p in pts]
        path = []
        for i in range(len(P) - 1):
            p0, p1, p2, p3 = P[max(i - 1, 0)], P[i], P[i + 1], P[min(i + 2, len(P) - 1)]
            for s in range(8):
                u = s / 8
                path.append(0.5 * ((2 * p1) + (p2 - p0) * u + (2 * p0 - 5 * p1 + 4 * p2 - p3) * u * u
                                   + (3 * p1 - p0 - 3 * p2 + p3) * u ** 3))
        path.append(P[-1])
        t = bmesh.new()
        prev = None
        for i, p in enumerate(path):
            d = (path[min(i + 1, len(path) - 1)] - path[max(i - 1, 0)]).normalized()
            q = d.to_track_quat("Z", "Y")
            ringv = [t.verts.new(p + q @ Vector((r * math.cos(2 * math.pi * k / n), r * math.sin(2 * math.pi * k / n), 0)))
                     for k in range(n)]
            if prev:
                for k in range(n):
                    t.faces.new((prev[k], prev[(k + 1) % n], ringv[(k + 1) % n], ringv[k]))
            prev = ringv
        self._merge(mat, t, Matrix())

    def meshes(self, name):
        out = []
        for mat, bm in self.bms.items():
            bmesh.ops.remove_doubles(bm, verts=bm.verts, dist=1e-5)
            uv = bm.loops.layers.uv.new("UVMap")
            for f in bm.faces:          # box projection, 1 uv unit = 1 scene unit
                f.smooth = True
                n = f.normal
                ax = max(range(3), key=lambda i: abs(n[i]))
                for l in f.loops:
                    c = l.vert.co
                    l[uv].uv = ((c.y, c.z), (c.x, c.z), (c.x, c.y))[ax]
            for e in bm.edges:
                if len(e.link_faces) == 2 and e.calc_face_angle(0) > math.radians(32):
                    e.smooth = False
            me = bpy.data.meshes.new(f"{name}__{mat}")
            bm.to_mesh(me)
            bm.free()
            me.materials.append(bpy.data.materials[mat])
            out.append(me)
        return out


root = bpy.data.objects.new("drone", None)
scene.collection.objects.link(root)


def place(name, meshes, at=(0, 0, 0), rot=(0, 0, 0)):
    e = bpy.data.objects.new(name, None)
    e.location, e.rotation_euler, e.parent = at, rot, root
    scene.collection.objects.link(e)
    for me in meshes:
        o = bpy.data.objects.new(f"{name}__{me.name.split('__')[1].split('.')[0]}", me)
        o.parent = e
        scene.collection.objects.link(o)
    return e


def rx(d): return Matrix.Rotation(math.radians(d), 4, "X")
def ry(d): return Matrix.Rotation(math.radians(d), 4, "Y")
def rz(d): return Matrix.Rotation(math.radians(d), 4, "Z")


def rrect(w, l, cx=0, cy=0, r=0.05, n=5):
    pts = []
    for sx, sy, a in ((1, 1, 0), (-1, 1, 90), (-1, -1, 180), (1, -1, 270)):
        for i in range(n + 1):
            t = math.radians(a + 90 * i / n)
            pts.append((cx + sx * (w / 2 - r) + r * math.cos(t), cy + sy * (l / 2 - r) + r * math.sin(t)))
    return pts


def hexa(cx, cy, r, n=6, a=0):
    return [(cx + r * math.cos(a + 2 * math.pi * i / n), cy + r * math.sin(a + 2 * math.pi * i / n)) for i in range(n)]


M = 1.42                      # motor offset from the centre on X and Y
CORNERS = {"fr": (1, -1), "fl": (-1, -1), "br": (1, 1), "bl": (-1, 1)}
POSTS = [(0.33, -1.12), (-0.33, -1.12), (0.36, 0.0), (-0.36, 0.0), (0.33, 1.12), (-0.33, 1.12)]

# ── Airframe plates ──────────────────────────────────────────────
outline = [(0.24, -1.34), (0.40, -1.18), (0.43, -0.72), (0.52, -0.42), (0.52, 0.42), (0.43, 0.72),
           (0.40, 1.18), (0.24, 1.34)]
outline = outline + [(-x, y) for x, y in reversed(outline)]
p = Part()
p.plate("carbon", outline, 0.05, holes=[
    rrect(0.40, 0.34, 0, -0.86), rrect(0.40, 0.34, 0, 0.86), rrect(0.16, 0.5, 0.33, 0, 0.04), rrect(0.16, 0.5, -0.33, 0, 0.04),
    rrect(0.30, 0.42, 0, 0, 0.05)])
for x, y in POSTS:
    p.cyl("steel", 0.038, 0.03, (x, y, -0.012), n=20, bevel=0.006)
place("plate_bottom", p.meshes("plate_bottom"), (0, 0, -0.05))

top = [(0.20, -1.30), (0.38, -1.16), (0.42, -0.60), (0.42, 0.60), (0.38, 1.16), (0.20, 1.30)]
top = top + [(-x, y) for x, y in reversed(top)]
p = Part()
p.plate("carbon", top, 0.045, holes=[
    rrect(0.42, 0.12, 0, -0.24, 0.04), rrect(0.07, 0.42, 0.29, 0.62, 0.03), rrect(0.07, 0.42, -0.29, 0.62, 0.03),
    hexa(0, 0.35, 0.09), hexa(0, 0.62, 0.09), hexa(0, 0.89, 0.09), rrect(0.30, 0.22, 0, -0.62, 0.04)])
for x, y in POSTS:
    p.cyl("orange", 0.046, 0.022, (x, y, 0.055), n=24, bevel=0.006)
    p.cyl("steel", 0.024, 0.02, (x, y, 0.066), n=6)
place("plate_top", p.meshes("plate_top"), (0, 0, 0.58))

p = Part()
for x, y in POSTS:
    p.cyl("alu", 0.036, 0.57, (x, y, 0), n=24)
    for z in (-0.2, 0, 0.2):
        p.ring("orange", 0.044, 0.034, 0.05, (x, y, z), n=24, bevel=0.006)
place("standoffs", p.meshes("standoffs"), (0, 0, 0.292))

# ── Arms (one mesh, four instances) ──────────────────────────────
L = math.hypot(M, M)
p = Part()                    # built along +X from the hub, motor at x = L
armo = [(0.22, 0.13), (0.62, 0.105), (1.50, 0.095), (1.74, 0.13), (1.86, 0.19), (2.00, 0.215), (2.14, 0.17), (2.20, 0.06)]
armo = armo + [(x, -y) for x, y in reversed(armo)]
p.plate("carbon", armo, 0.09, holes=[rrect(0.52, 0.075, 1.18, 0, 0.034), rrect(0.22, 0.075, 0.74, 0, 0.034)], bevel=0.014)
p.box("black", (0.62, 0.12, 0.035), (1.18, 0, 0.105), bevel=0.012)      # wire cover
for dy, m_ in ((-0.03, "black"), (0, "orange"), (0.03, "black")):
    p.tube(m_, [(0.40, dy, 0.10), (0.65, dy, 0.115), (0.9, dy, 0.112)], 0.013, 8)
    p.tube(m_, [(1.46, dy, 0.112), (1.62, dy, 0.112), (1.84, dy, 0.13)], 0.013, 8)
arm_mesh = p.meshes("arm")

p = Part()                    # landing leg below the motor
p.cyl("black", 0.085, 0.09, (0, 0, -0.045), n=28, bevel=0.012)
p.cyl("carbon", 0.036, 0.72, (0, 0, -0.42), n=20, r2=0.045)
p.cyl("rubber", 0.075, 0.10, (0, 0, -0.80), n=24, r2=0.05, bevel=0.015)
p.ring("orange", 0.049, 0.036, 0.035, (0, 0, -0.62), n=24)
leg_mesh = p.meshes("leg")

# ── Motors ───────────────────────────────────────────────────────
p = Part()
p.cyl("black", 0.17, 0.035, (0, 0, 0.018), n=40, bevel=0.008)
p.cyl("alu", 0.06, 0.24, (0, 0, 0.13), n=24)
for i in range(12):                                                    # stator teeth + windings
    r = rz(i * 30)
    p.box("steel", (0.075, 0.026, 0.13), (r @ Vector((0.098, 0, 0.118))), r, 0.004, 1)
    p.box("copper", (0.052, 0.040, 0.105), (r @ Vector((0.096, 0, 0.118))), r, 0.012, 2)
p.ring("black", 0.182, 0.160, 0.135, (0, 0, 0.135), n=48, bevel=0.006)   # bell wall
p.ring("alu", 0.184, 0.158, 0.02, (0, 0, 0.062), n=48, bevel=0.004)
p.ring("orange", 0.1845, 0.158, 0.014, (0, 0, 0.198), n=48, bevel=0.003)
for i in range(6):                                                     # bell spokes
    r = rz(i * 60)
    p.box("black", (0.13, 0.036, 0.028), (r @ Vector((0.105, 0, 0.214))), r, 0.008, 2)
p.cyl("black", 0.062, 0.045, (0, 0, 0.222), n=32, bevel=0.008)
p.cyl("steel", 0.025, 0.17, (0, 0, 0.30), n=20)
motor_mesh = p.meshes("motor")


# ── Propellers: twisted, tapered aerofoil blades ─────────────────
def prop(direction):
    q = Part()
    R, N, K = 0.86, 22, 9
    t = bmesh.new()
    for b in range(3):
        rot = Matrix.Rotation(2 * math.pi * b / 3, 4, "Z")
        rows = []
        for i in range(N + 1):
            u = i / N
            r = 0.055 + (R - 0.055) * u
            chord = 0.075 + 0.125 * math.sin(math.pi * min(u * 1.25 + 0.06, 1) ** 0.8) * (1 - 0.25 * u)
            if u > 0.93:
                chord *= math.sqrt(max(1 - ((u - 0.93) / 0.075) ** 2, 0.02))
            pitch = math.radians(36 - 25 * u ** 0.7)
            sweep = -0.05 * math.sin(math.pi * u) + 0.05 * u * u
            thick = 0.017 * (1 - 0.72 * u) + 0.0025
            loop = []
            for side in (1, -1):
                for k in range(K):
                    c = k / (K - 1) if side == 1 else 1 - k / (K - 1)
                    if side == -1 and k in (0, K - 1):
                        continue
                    camber = 0.09 * chord * math.sin(math.pi * c)
                    tz = camber + side * thick * math.sin(math.pi * c ** 0.6)
                    x = (c - 0.4) * chord
                    y0 = x * math.cos(pitch) + tz * math.sin(pitch) + sweep
                    z0 = -x * math.sin(pitch) + tz * math.cos(pitch) + 0.02 * u
                    loop.append(t.verts.new(rot @ Vector((r, direction * y0, z0))))
            rows.append(loop)
        for a_, b_ in zip(rows, rows[1:]):
            for k in range(len(a_)):
                k2 = (k + 1) % len(a_)
                t.faces.new((a_[k], a_[k2], b_[k2], b_[k]))
        t.faces.new(rows[0])
        t.faces.new(rows[-1])
    bmesh.ops.recalc_face_normals(t, faces=t.faces)
    q._merge("prop", t, Matrix())
    q.cyl("prop", 0.082, 0.07, (0, 0, 0), n=36, bevel=0.012)
    q.cyl("alu", 0.05, 0.022, (0, 0, 0.044), n=28, bevel=0.005)
    q.cyl("orange", 0.042, 0.055, (0, 0, 0.078), n=6, bevel=0.006)
    return q.meshes("prop_ccw" if direction > 0 else "prop_cw")


prop_ccw, prop_cw = prop(1), prop(-1)
for k, (sx, sy) in CORNERS.items():
    place(f"arm_{k}", arm_mesh, (0, 0, 0.0), (0, 0, math.atan2(sy, sx)))
    place(f"leg_{k}", leg_mesh, (sx * M, sy * M, 0.0))
    place(f"motor_{k}", motor_mesh, (sx * M, sy * M, 0.09))
    place(f"prop_{k}", prop_ccw if k in ("fr", "bl") else prop_cw, (sx * M, sy * M, 0.41))

# ── Speed controller + flight controller stack ───────────────────
p = Part()
p.plate("pcb_black", rrect(0.42, 0.46, r=0.05), 0.018, bevel=0.003)
for sx in (-1, 1):
    for j in range(4):
        p.box("chip", (0.055, 0.075, 0.018), (sx * 0.15, -0.155 + j * 0.10, 0.028), bevel=0.004)
        p.box("gold", (0.028, 0.05, 0.004), (sx * 0.196, -0.155 + j * 0.10, 0.020), bevel=0)
p.box("chip", (0.09, 0.09, 0.016), (0, 0.02, 0.027), bevel=0.004)
p.cyl("steel", 0.045, 0.09, (0.05, 0.20, 0.06), n=24, bevel=0.008)
p.cyl("steel", 0.045, 0.09, (-0.05, 0.20, 0.06), n=24, bevel=0.008)
for x in (-0.153, 0.153):
    for y in (-0.19, 0.19):
        p.cyl("rubber", 0.028, 0.10, (x, y, -0.04), n=16)
place("esc", p.meshes("esc"), (0, 0, 0.14))

p = Part()
p.plate("pcb_black", rrect(0.38, 0.38, r=0.06), 0.018, bevel=0.003)
p.box("chip", (0.13, 0.13, 0.02), (0, 0, 0.028), rz(45), 0.004)           # F722 MCU
p.box("label", (0.05, 0.012, 0.002), (0, 0, 0.0385), rz(45), 0)
p.box("chip", (0.045, 0.045, 0.014), (0.10, 0.09, 0.025), bevel=0.003)
p.box("chip", (0.055, 0.035, 0.014), (-0.10, 0.10, 0.025), bevel=0.003)
p.box("steel", (0.09, 0.07, 0.032), (0, -0.165, 0.034), bevel=0.008)     # USB
for x in (-0.12, 0.12):
    p.box("white", (0.05, 0.10, 0.038), (x * 1.25, -0.03, 0.037), bevel=0.006)
p.box("white", (0.14, 0.045, 0.038), (0, 0.155, 0.037), bevel=0.006)
for i in range(6):
    p.cyl("gold", 0.009, 0.004, (-0.07 + i * 0.028, 0.115, 0.020), n=12)
for x in (-0.153, 0.153):
    for y in (-0.153, 0.153):
        p.ring("gold", 0.032, 0.018, 0.022, (x, y, 0.009), n=20)
        p.cyl("orange", 0.026, 0.09, (x, y, -0.035), n=16, bevel=0.006)
place("fc", p.meshes("fc"), (0, 0, 0.32))

# ── Raspberry Pi 4 (85 x 56 mm), USB side toward the nose ────────
p = Part()
p.plate("pcb_green", rrect(0.56, 0.85, r=0.03), 0.016, bevel=0.002)
for i in range(20):                                                    # 40-pin header
    for j in (0, 1):
        p.box("gold", (0.0065, 0.0065, 0.085), (0.232 + j * 0.0254, 0.36 - i * 0.0254, 0.062), bevel=0)
p.box("black", (0.052, 0.512, 0.026), (0.2447, 0.119, 0.029), bevel=0.003)
p.box("steel", (0.15, 0.15, 0.024), (-0.015, 0.095, 0.028), bevel=0.008)       # SoC
p.box("chip", (0.15, 0.10, 0.012), (-0.015, -0.055, 0.022), bevel=0.003)       # RAM
p.box("chip", (0.06, 0.06, 0.010), (-0.02, -0.165, 0.021), bevel=0.002)
p.box("chip", (0.05, 0.05, 0.010), (0.10, -0.24, 0.021), bevel=0.002)
p.box("steel", (0.12, 0.10, 0.016), (0.13, 0.33, 0.024), bevel=0.004)          # WiFi can
for x in (0.0, -0.18):                                                          # USB stacks
    p.box("steel", (0.13, 0.17, 0.155), (x, -0.365, 0.094), bevel=0.006)
    for z in (0.06, 0.13):
        p.box("black", (0.105, 0.01, 0.045), (x, -0.452, z), bevel=0.002)
        p.box("pcb_blue" if x == 0 else "white", (0.085, 0.012, 0.012), (x, -0.4525, z + 0.006), bevel=0.001)
p.box("steel", (0.16, 0.21, 0.135), (0.178, -0.345, 0.084), bevel=0.006)       # Ethernet
p.box("black", (0.115, 0.01, 0.085), (0.178, -0.452, 0.078), bevel=0.002)
p.box("steel", (0.075, 0.09, 0.032), (-0.25, 0.305, 0.032), bevel=0.012)       # USB-C
for y in (0.165, 0.03):
    p.box("steel", (0.075, 0.07, 0.034), (-0.25, y, 0.033), bevel=0.008)       # micro HDMI
p.box("black", (0.12, 0.07, 0.06), (-0.215, -0.11, 0.046), bevel=0.006)        # 3.5 mm A/V jack
p.cyl("black", 0.03, 0.03, (-0.288, -0.11, 0.046), ry(90), n=24)
p.box("white", (0.20, 0.03, 0.055), (-0.13, -0.045, 0.043), bevel=0.004)       # CSI connector
p.box("white", (0.20, 0.03, 0.055), (-0.02, 0.395, 0.043), bevel=0.004)        # DSI connector
for i in range(14):
    p.box("white" if i % 3 else "gold", (0.012, 0.02, 0.008),
          (-0.14 + (i % 7) * 0.035, 0.20 + (i // 7) * 0.05, 0.02), bevel=0.001)
for x, y in ((0.245, 0.39), (-0.245, 0.39), (0.245, -0.19), (-0.245, -0.19)):
    p.ring("gold", 0.031, 0.015, 0.018, (x, y, 0.008), n=20)
    p.cyl("alu", 0.026, 0.11, (x, y, -0.055), n=6)
place("pi4", p.meshes("pi4"), (0, -0.66, 0.735))

# ── Battery on the rear deck ─────────────────────────────────────
p = Part()
p.box("black", (0.44, 1.18, 0.40), (0, 0, 0), bevel=0.045, seg=4)
p.box("label", (0.30, 0.62, 0.004), (0, -0.04, 0.201), bevel=0.0)
p.box("orange", (0.30, 0.10, 0.006), (0, -0.36, 0.202), bevel=0.0)
for sx in (-1, 1):
    p.box("orange", (0.004, 0.62, 0.055), (sx * 0.2205, -0.04, 0.06), bevel=0)
for y in (-0.26, 0.30):                                                          # straps
    p.box("rubber", (0.47, 0.13, 0.43), (0, y, -0.002), bevel=0.05, seg=4)
    p.box("orange", (0.13, 0.135, 0.012), (0.10, y, 0.218), bevel=0.005)
p.tube("orange", [(0.06, 0.57, 0.05), (0.07, 0.70, 0.06), (0.07, 0.78, -0.06), (0.06, 0.74, -0.24)], 0.028)
p.tube("black", [(-0.06, 0.57, 0.05), (-0.05, 0.70, 0.06), (-0.05, 0.78, -0.06), (-0.04, 0.74, -0.24)], 0.028)
p.box("gold", (0.17, 0.10, 0.16), (0.01, 0.74, -0.30), bevel=0.02)
place("battery", p.meshes("battery"), (0, 0.50, 0.85))

# ── Rear bay: video transmitter + RC receiver ────────────────────
p = Part()
p.box("steel", (0.30, 0.36, 0.055), (0, 0, 0), bevel=0.012)
for i in range(7):
    p.box("steel", (0.27, 0.014, 0.05), (0, -0.135 + i * 0.045, 0.045), bevel=0.003)
p.box("pcb_blue", (0.32, 0.40, 0.014), (0, 0, -0.036), bevel=0.002)
p.cyl("gold", 0.030, 0.09, (0, 0.23, 0.005), rx(90), n=6)
p.tube("black", [(0, 0.27, 0.005), (0, 0.42, 0.02), (0, 0.52, 0.16), (0, 0.56, 0.38)], 0.022, 12)
p.cyl("orange", 0.085, 0.10, (0, 0.575, 0.47), rx(-8), n=36, bevel=0.03)
p.cyl("black", 0.05, 0.05, (0, 0.567, 0.41), rx(-8), n=28, bevel=0.01)
place("vtx", p.meshes("vtx"), (0, 0.86, 0.13))

p = Part()
p.box("black", (0.22, 0.30, 0.09), (0, 0, 0), bevel=0.02, seg=3)
p.box("label", (0.14, 0.18, 0.003), (0, 0, 0.046), bevel=0)
p.box("white", (0.16, 0.03, 0.05), (0, -0.155, 0), bevel=0.004)
for sx in (-1, 1):
    p.tube("black", [(sx * 0.06, 0.15, 0), (sx * 0.20, 0.26, 0.0), (sx * 0.46, 0.34, 0.02), (sx * 0.66, 0.36, 0.10)], 0.011, 8)
    p.tube("steel", [(sx * 0.66, 0.36, 0.10), (sx * 0.74, 0.365, 0.15), (sx * 0.80, 0.37, 0.20)], 0.007, 8)
place("receiver", p.meshes("receiver"), (0, 0.80, 0.36))

# ── Nose: sensor mount, camera, thermal array, LD2450 ────────────
TILT = 32                                                                # degrees, forward-down
p = Part()
p.box("black", (0.86, 0.035, 0.46), (0, 0, 0), bevel=0.016)
p.box("orange", (0.86, 0.037, 0.018), (0, -0.001, 0.205), bevel=0.004)
for sx in (-1, 1):
    p.box("black", (0.035, 0.36, 0.12), (sx * 0.25, 0.17, 0.12), rx(TILT), bevel=0.012)
    p.cyl("steel", 0.022, 0.05, (sx * 0.39, -0.012, 0.17), rx(90), n=6)
    p.cyl("steel", 0.022, 0.05, (sx * 0.39, -0.012, -0.18), rx(90), n=6)
place("mount", p.meshes("mount"), (0, -1.52, 0.10), (math.radians(TILT), 0, 0))
# Everything below is modelled facing -Y and shares the mount's tilt.
Rm = Matrix.Rotation(math.radians(TILT), 4, "X")


def on_mount(x, z, out):
    return tuple(Vector((0, -1.52, 0.10)) + (Rm @ Vector((x, -out, z))))


T = (math.radians(TILT), 0, 0)
p = Part()                                                                # Pi Camera Module 3
p.box("pcb_green", (0.28, 0.016, 0.27), (0, 0, 0), bevel=0.002)
p.box("chip", (0.14, 0.05, 0.14), (0, -0.032, 0.02), bevel=0.012)
p.cyl("black", 0.062, 0.05, (0, -0.075, 0.02), rx(90), n=36, bevel=0.008)
p.cyl("lens", 0.044, 0.012, (0, -0.103, 0.02), rx(90), n=32, bevel=0.004)
p.ring("orange", 0.066, 0.056, 0.012, (0, -0.098, 0.02), rx(90), n=36)
p.box("white", (0.20, 0.03, 0.035), (0, -0.018, -0.115), bevel=0.004)
for x in (-0.115, 0.115):
    for z in (-0.06, 0.11):
        p.cyl("gold", 0.018, 0.02, (x, 0, z), rx(90), n=16)
place("camera", p.meshes("camera"), on_mount(0, 0.045, 0.045), T)

p = Part()                                                                # MLX90640 breakout
p.box("pcb_purple", (0.25, 0.016, 0.25), (0, 0, 0), bevel=0.002)
p.cyl("steel", 0.070, 0.025, (0, -0.02, 0.02), rx(90), n=36, bevel=0.005)
p.cyl("steel", 0.060, 0.085, (0, -0.055, 0.02), rx(90), n=36, bevel=0.010)
p.cyl("lens", 0.036, 0.010, (0, -0.099, 0.02), rx(90), n=28)
for i in range(6):
    p.cyl("gold", 0.0095, 0.022, (-0.07 + i * 0.028, 0, -0.10), rx(90), n=12)
p.box("chip", (0.05, 0.016, 0.03), (0.085, -0.014, -0.055), bevel=0.003)
for x in (-0.10, 0.10):
    p.cyl("gold", 0.017, 0.02, (x, 0, 0.10), rx(90), n=16)
place("thermal", p.meshes("thermal"), on_mount(-0.285, 0.045, 0.045), T)

p = Part()                                                                # HLK-LD2450 (44 x 15 mm)
p.box("pcb_black", (0.17, 0.016, 0.42), (0, 0, 0), bevel=0.002)
for i in range(4):                                                     # patch antennas
    p.box("gold", (0.05, 0.004, 0.036), (-0.036, -0.010, 0.155 - i * 0.052), bevel=0)
    p.box("gold", (0.05, 0.004, 0.036), (0.036, -0.010, 0.155 - i * 0.052), bevel=0)
p.box("chip", (0.07, 0.016, 0.07), (0, -0.014, -0.075), bevel=0.004)
p.box("white", (0.10, 0.04, 0.04), (0, -0.024, -0.175), bevel=0.004)
place("ld2450", p.meshes("ld2450"), on_mount(0.285, 0.0, 0.045), T)

# ── Belly: C4001 presence radar on foam, facing straight down ────
p = Part()
p.box("rubber", (0.36, 0.40, 0.07), (0, 0, 0.055), bevel=0.02)
p.box("pcb_black", (0.30, 0.34, 0.016), (0, 0, 0.01), bevel=0.003)
for i in range(3):
    for j in range(4):
        p.box("gold", (0.038, 0.030, 0.004), (-0.055 + i * 0.055, -0.115 + j * 0.045, 0.0), bevel=0)
p.box("chip", (0.07, 0.07, 0.016), (0, 0.085, -0.006), bevel=0.004)
p.box("white", (0.12, 0.05, 0.05), (0, 0.145, -0.02), bevel=0.005)
p.box("chip", (0.05, 0.03, 0.02), (0.11, 0.06, -0.008), bevel=0.004)
place("c4001", p.meshes("c4001"), (0, 0.30, -0.14))

# ── Export ───────────────────────────────────────────────────────
tris = sum(len(p_.vertices) - 2 for o in bpy.data.objects if o.type == "MESH" for p_ in o.data.polygons)
os.makedirs(os.path.dirname(OUT), exist_ok=True)
bpy.ops.export_scene.gltf(filepath=OUT, export_format="GLB", export_yup=True, export_apply=False,
                          export_cameras=False, export_lights=False)
bpy.ops.wm.save_as_mainfile(filepath=BLEND, compress=True)
print(f"OK {tris} triangles, {os.path.getsize(OUT) / 1e6:.2f} MB -> {OUT}")
