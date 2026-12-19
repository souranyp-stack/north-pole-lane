# Step 1 for a Tripo character: stand it up facing -Y (glTF +Z, the scene's forward), feet at z = 0,
# scaled to a real height, decimated for the web, textures shrunk; then orthographic front and side
# renders at a known scale (1000 px per model height) to measure joint positions from.
# Usage: Blender -b --factory-startup -P normalize.py -- <raw.glb> <out.glb> <out_prefix> <height_m> <tris> [turn_deg=-90] [texture_px=2048]
import bpy, bmesh, sys, math
from mathutils import Matrix, Vector
a = sys.argv[sys.argv.index("--") + 1:]
src, dst, pre, H, TRIS = a[0], a[1], a[2], float(a[3]), int(a[4])
TURN = float(a[5]) if len(a) > 5 else -90.0
TEX = int(a[6]) if len(a) > 6 else 2048
bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.ops.import_scene.gltf(filepath=src)
meshes = [o for o in bpy.context.scene.objects if o.type == "MESH"]
bpy.ops.object.select_all(action="DESELECT")
for o in meshes: o.select_set(True)
bpy.context.view_layer.objects.active = meshes[0]
if len(meshes) > 1: bpy.ops.object.join()
obj = bpy.context.view_layer.objects.active
bpy.ops.object.parent_clear(type="CLEAR_KEEP_TRANSFORM")
for o in list(bpy.context.scene.objects):
    if o is not obj: bpy.data.objects.remove(o)
bpy.ops.object.transform_apply(location=True, rotation=True, scale=True)
me = obj.data
me.transform(Matrix.Rotation(math.radians(TURN), 4, "Z"))
xs = [v.co.x for v in me.vertices]; ys = [v.co.y for v in me.vertices]; zs = [v.co.z for v in me.vertices]
s = H / (max(zs) - min(zs))
me.transform(Matrix.Scale(s, 4) @ Matrix.Translation((-(max(xs) + min(xs)) / 2, -(max(ys) + min(ys)) / 2, -min(zs))))
me.update()
# glTF splits vertices along every UV seam; weld them first, or decimation pulls the two sides of
# each seam apart and opens cracks (UVs live on the face corners, so they survive the weld)
bm = bmesh.new(); bm.from_mesh(me)
nv = len(bm.verts); bmesh.ops.remove_doubles(bm, verts=bm.verts, dist=H * 2e-5)
print("welded", nv - len(bm.verts), "seam vertices"); bm.to_mesh(me); bm.free(); me.update()
me.calc_loop_triangles(); n0 = len(me.loop_triangles)
d = obj.modifiers.new("Decimate", "DECIMATE"); d.ratio = min(1.0, TRIS / n0); d.use_collapse_triangulate = True
bpy.ops.object.modifier_apply(modifier=d.name)
bm = bmesh.new(); bm.from_mesh(me)
bmesh.ops.remove_doubles(bm, verts=bm.verts, dist=1e-5)
bmesh.ops.dissolve_degenerate(bm, edges=bm.edges, dist=1e-6)
bm.to_mesh(me); bm.free(); me.validate(verbose=False)
me.calc_loop_triangles(); print(f"triangles {n0} -> {len(me.loop_triangles)}")
bpy.ops.object.shade_smooth()
# Tripo's texture atlases leave the gaps between UV islands black (and the normal map's gaps empty),
# which shows as black cracks along every seam once the mesh is decimated and the maps shrunk.
# Bleed each island's edge pixels outward into the gaps first.
import numpy as np
def gutter_mask(img):
    w, h = img.size; a = np.empty(w * h * 4, np.float32); img.pixels.foreach_get(a); a = a.reshape(h, w, 4)
    if img.name.lower().startswith("normal"): return a, a[..., 2] < 0.3
    return a, a[..., :3].max(axis=2) < 0.025
def bleed(img, mask=None, iters=24):
    a, m = gutter_mask(img)
    if mask is not None and mask.shape == m.shape: m = mask
    print(img.name, "gutter share", round(float(m.mean()), 3))
    a = a.copy(); filled = ~m
    for _ in range(iters):
        acc = np.zeros_like(a); cnt = np.zeros(m.shape, np.float32)
        for dy, dx in ((1, 0), (-1, 0), (0, 1), (0, -1)):
            f = np.roll(filled, (dy, dx), (0, 1)); acc += np.roll(a, (dy, dx), (0, 1)) * f[..., None]; cnt += f
        grow = (~filled) & (cnt > 0)
        a[grow] = acc[grow] / cnt[grow][:, None]; filled = filled | grow
        if filled.all(): break
    a[..., 3] = 1.0
    img.pixels.foreach_set(a.ravel()); img.update()
# Meshy calls its maps Image_0 and so on: name each by what the material uses it for
for mat in bpy.data.materials:
    if not mat.use_nodes: continue
    for l in mat.node_tree.links:
        n = l.from_node
        if l.to_socket.name == "Base Color" and n.type == "TEX_IMAGE": n.image.name = "color"
        if n.type in ("SEPARATE_COLOR", "SEPRGB"):
            for k in n.inputs[0].links:
                if k.from_node.type == "TEX_IMAGE": k.from_node.image.name = "orm"
color = next((i for i in bpy.data.images if i.name.lower().startswith("color")), None)
cmask = gutter_mask(color)[1] if color else None
for img in bpy.data.images:
    n = img.name.lower()
    if n.startswith("color"): bleed(img)
    elif n.startswith("normal"): bleed(img)
    elif n.startswith("orm"): bleed(img, cmask)
for img in bpy.data.images:
    t = TEX // 2 if img.name.lower().startswith("orm") else TEX
    if img.size[0] > t: img.scale(t, t); print("resized", img.name, t)
for mat in bpy.data.materials:
    b = next((n for n in mat.node_tree.nodes if n.type == "BSDF_PRINCIPLED"), None)
    if b: b.inputs["Emission Strength"].default_value = 0.0
bpy.ops.export_scene.gltf(filepath=dst, export_format="GLB", export_yup=True, export_image_format="WEBP", export_image_quality=88, export_animations=False)
xs = [v.co.x for v in me.vertices]; ys = [v.co.y for v in me.vertices]
print("bounds x", round(min(xs), 3), round(max(xs), 3), "y", round(min(ys), 3), round(max(ys), 3), "z 0", H)
sc = bpy.context.scene
sc.render.engine = "BLENDER_WORKBENCH"; sc.display.shading.light = "STUDIO"; sc.display.shading.color_type = "TEXTURE"
sc.render.resolution_x = sc.render.resolution_y = 1100
cam = bpy.data.objects.new("cam", bpy.data.cameras.new("cam")); sc.collection.objects.link(cam); sc.camera = cam
cam.data.type = "ORTHO"; cam.data.ortho_scale = H * 1.1
for name, d in (("front", Vector((0, -1, 0))), ("side", Vector((1, 0, 0)))):
    c = Vector((0, 0, H / 2)); cam.location = c + d * 5
    cam.rotation_euler = (c - cam.location).to_track_quat("-Z", "Y").to_euler()
    sc.render.filepath = f"{pre}_{name}.png"; bpy.ops.render.render(write_still=True)
print("scale: 1000 px per", H, "m; image centre = (0, z", H / 2, ")")
