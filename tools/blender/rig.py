# Step 2: build a humanoid skeleton from measured joints and skin the normalized character with
# automatic weights. Joints are in metres in Blender space (X = the character's left, -Y = front,
# Z up, feet at 0), from the front and side renders normalize.py made.
# The skirt option keeps a coat or tunic hem following the hips instead of tearing with the legs.
# Usage: Blender -b --factory-startup -P rig.py -- <norm.glb> <joints.json> <out.glb>
import bpy, sys, json
from mathutils import Vector
a = sys.argv[sys.argv.index("--") + 1:]
src, jpath, dst = a
cfg = json.load(open(jpath)); J = {k: Vector(v) for k, v in cfg["joints"].items()}
for k, v in list(cfg.get("side", {}).items()):
    J["Left" + k] = Vector(v); J["Right" + k] = Vector((-v[0], v[1], v[2]))
bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.ops.import_scene.gltf(filepath=src)
obj = next(o for o in bpy.context.scene.objects if o.type == "MESH")
arm = bpy.data.armatures.new("Rig"); rig = bpy.data.objects.new("Rig", arm); bpy.context.scene.collection.objects.link(rig)
bpy.ops.object.select_all(action="DESELECT"); bpy.context.view_layer.objects.active = rig; rig.select_set(True)
bpy.ops.object.mode_set(mode="EDIT"); eb = arm.edit_bones
def bone(n, h, t, parent=None, connect=False):
    b = eb.new(n); b.head, b.tail = J[h], J[t]
    if parent: b.parent = eb[parent]; b.use_connect = connect and (eb[parent].tail - b.head).length < 1e-5
if "bones" in cfg:
    # any skeleton: [name, head joint, tail joint, parent]; Left/Right in a name are mirrored
    for name, h, t, par in cfg["bones"]:
        for S in (("Left", "Right") if "{S}" in name else ("",)):
            f = lambda x: x.replace("{S}", S) if x else x
            bone(f(name), f(h), f(t), f(par), False)
else:
  bone("Hips", "Hips", "Spine"); bone("Spine", "Spine", "Spine1", "Hips", True); bone("Spine1", "Spine1", "Neck", "Spine", True)
  bone("Neck", "Neck", "Head", "Spine1", True); bone("Head", "Head", "HeadTop", "Neck", True)
  if "Hat" in J: bone("Hat", "Hat", "Hat1", "Head"); bone("Hat1", "Hat1", "HatEnd", "Hat", True)
  for S in ("Left", "Right"):
    bone(S + "Shoulder", S + "Shoulder", S + "Arm", "Spine1"); bone(S + "Arm", S + "Arm", S + "ForeArm", S + "Shoulder", True)
    bone(S + "ForeArm", S + "ForeArm", S + "Hand", S + "Arm", True); bone(S + "Hand", S + "Hand", S + "HandEnd", S + "ForeArm", True)
    bone(S + "UpLeg", S + "UpLeg", S + "Leg", "Hips"); bone(S + "Leg", S + "Leg", S + "Foot", S + "UpLeg", True)
    bone(S + "Foot", S + "Foot", S + "ToeEnd", S + "Leg", True)
for b in eb: b.align_roll(Vector((0, -1, 0)) if abs(b.vector.normalized().y) < 0.9 else Vector((0, 0, 1)))
bpy.ops.object.mode_set(mode="OBJECT")
# Tripo meshes are many separate pieces (beard curls, fur trim, bells). Bone heat solves each piece on
# its own, so touching pieces get different weights and tear apart when the bones turn. Solve the
# weights once on a voxel-remeshed copy (one closed skin), then copy them onto the real mesh.
proxy = obj.copy(); proxy.data = obj.data.copy(); bpy.context.scene.collection.objects.link(proxy)
rm = proxy.modifiers.new("Remesh", "REMESH"); rm.mode = "VOXEL"; rm.voxel_size = cfg.get("voxel", 0.008) * max(v.co.z for v in obj.data.vertices)
bpy.ops.object.select_all(action="DESELECT"); proxy.select_set(True); bpy.context.view_layer.objects.active = proxy
bpy.ops.object.modifier_apply(modifier=rm.name)
print("proxy verts", len(proxy.data.vertices))
bpy.ops.object.select_all(action="DESELECT"); proxy.select_set(True); rig.select_set(True); bpy.context.view_layer.objects.active = rig
bpy.ops.object.parent_set(type="ARMATURE_AUTO")
for b in arm.bones: obj.vertex_groups.new(name=b.name)
dt = obj.modifiers.new("Weights", "DATA_TRANSFER"); dt.object = proxy
dt.use_vert_data = True; dt.data_types_verts = {"VGROUP_WEIGHTS"}; dt.vert_mapping = "POLYINTERP_NEAREST"
dt.layers_vgroup_select_src = "ALL"; dt.layers_vgroup_select_dst = "NAME"
bpy.ops.object.select_all(action="DESELECT"); obj.select_set(True); bpy.context.view_layer.objects.active = obj
bpy.ops.object.modifier_apply(modifier=dt.name)
bpy.data.objects.remove(proxy)
obj.parent = rig; mod = obj.modifiers.new("Armature", "ARMATURE"); mod.object = rig
vg = obj.vertex_groups
unw = sum(1 for v in obj.data.vertices if not any(g.weight > 1e-4 for g in v.groups))
print("unweighted after auto:", unw, "of", len(obj.data.vertices))
# skirt: above the hem line, the leg bones hand most of their pull to the hips, fading to the hem
sk = cfg.get("skirt")
if sk:
    top, hem, rx = sk["top"], sk["hem"], sk.get("rx", 1.0)
    H = vg["Hips"]
    for v in obj.data.vertices:
        z = v.co.z
        if z > top or z < hem - 0.02 or abs(v.co.x) > rx: continue
        k = min(1.0, max(0.0, (z - hem) / (top - hem))) * 0.85 + 0.1     # how much moves to the hips
        moved = 0.0
        for g in v.groups:
            nm = vg[g.group].name
            if nm.endswith("UpLeg") or nm.endswith("Leg"):
                m = g.weight * k; g.weight -= m; moved += m
        if moved > 0: H.add([v.index], moved, "ADD")
# strip: inside a garment's silhouette (|x| under a line that widens downward, below zmax) the named
# bones' weight goes to another bone, so a robe hanging close to the arms doesn't follow them
for st in cfg.get("strip", []):
    keys, to = st["bones"], vg[st["to"]]
    segs = [(b.head_local.copy(), b.tail_local.copy()) for b in arm.bones if any(k in b.name for k in keys)]
    def segd(p):
        best = 9.0
        for a, b in segs:
            ab = b - a; t = max(0.0, min(1.0, (p - a).dot(ab) / max(ab.length_squared, 1e-9))); best = min(best, (a + ab * t - p).length)
        return best
    near, far = st.get("near", 0.045), st.get("far", 0.075)
    for v in obj.data.vertices:
        z = v.co.z
        lim = st["x0"] + (st["zmax"] - z) * st["slope"]
        if z > st["zmax"] or abs(v.co.x) > lim: continue
        # a soft edge: full strength well inside the silhouette and well away from the arm bones
        d = segd(v.co); k = min(1.0, max(0.0, (d - near) / (far - near))) * min(1.0, (lim - abs(v.co.x)) / 0.02 + 0.0)
        if k <= 0: continue
        moved = 0.0
        for g in v.groups:
            nm = vg[g.group].name
            if any(kk in nm for kk in keys): m = g.weight * k; g.weight -= m; moved += m
        if moved > 0: to.add([v.index], moved, "ADD")
# any vertex automatic weights missed follows the nearest bone head
if unw:
    heads = [(b.name, (rig.matrix_world @ b.head_local)) for b in arm.bones]
    for v in obj.data.vertices:
        if any(g.weight > 1e-4 for g in v.groups): continue
        n = min(heads, key=lambda h: (h[1] - v.co).length)[0]; vg[n].add([v.index], 1.0, "REPLACE")
bpy.context.view_layer.objects.active = obj
bpy.ops.object.vertex_group_limit_total(group_select_mode="ALL", limit=4)
bpy.ops.object.vertex_group_normalize_all(group_select_mode="ALL", lock_active=False)
bpy.ops.export_scene.gltf(filepath=dst, export_format="GLB", export_yup=True, export_image_format="WEBP", export_image_quality=88,
                          export_skins=True, export_animations=False, export_morph=False, export_tangents=False)
print("exported", dst)
