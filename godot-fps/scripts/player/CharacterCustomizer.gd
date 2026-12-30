extends Node3D
class_name BlackTideCustomizer
const SLOTS={"head":["Helmet","Balaclava","Respirator","NVG","Carbon mask","Hood","Headset","Gas mask"],"vest":["Light rig","Assault vest","Sniper rig","Belt","Plates","Recon rig"],"gloves":["Kevlar","Leather","Carbon","Winter","Assault","Fingerless"],"suit":["Urban","Forest","Desert","Black","Arctic","Gold","Graphite","Grey"]}
var selected={"head":0,"vest":0,"gloves":0,"suit":1}
var model: Node3D
func _ready() -> void:
    var loader=get_node_or_null("/root/BlackTide/AssetLoader") as BlackTideAssetLoader
    model=loader.instantiate_model_or_fallback("operator") if loader else Node3D.new()
    model.name="OperatorModel"
    add_child(model)
    apply_loadout(selected)
func apply_loadout(loadout: Dictionary) -> void:
    for slot in SLOTS:
        if loadout.has(slot): selected[slot]=clampi(int(loadout[slot]),0,SLOTS[slot].size()-1)
    if not is_instance_valid(model): return
    for child in model.get_children(): child.queue_free()
    var colors=[Color(0.16,0.22,0.18),Color(0.25,0.29,0.27),Color(0.48,0.38,0.24),Color(0.07,0.09,0.1),Color(0.68,0.72,0.72),Color(0.56,0.42,0.19),Color(0.18,0.2,0.22),Color(0.35,0.38,0.33)]
    _part("Torso",Vector3(0,1.2,0),Vector3(0.7,0.8,0.35),colors[selected.suit])
    _part("Vest",Vector3(0,1.25,-0.02),Vector3(0.72,0.55,0.38),colors[selected.vest%8])
    _part("Head",Vector3(0,1.9,0),Vector3(0.34,0.38,0.32),Color(0.55,0.43,0.34))
    _part("Headgear",Vector3(0,2.08,0),Vector3(0.4,0.16,0.4),colors[(selected.head+2)%8])
    for side in [-1.0,1.0]:
        _part("Arm",Vector3(side*0.47,1.25,0),Vector3(0.22,0.7,0.25),colors[selected.suit])
        _part("Glove",Vector3(side*0.49,0.84,0),Vector3(0.23,0.22,0.25),colors[selected.gloves%8])
        _part("Leg",Vector3(side*0.19,0.48,0),Vector3(0.25,0.76,0.29),colors[selected.suit].darkened(0.12))
func _part(label: String,pos: Vector3,size: Vector3,color: Color) -> void:
    var node=MeshInstance3D.new()
    node.name=label
    var mesh=BoxMesh.new()
    mesh.size=size
    node.mesh=mesh
    var mat=StandardMaterial3D.new()
    mat.albedo_color=color
    node.material_override=mat
    node.position=pos
    model.add_child(node)
func cycle_slot(slot: String,direction:=1) -> void:
    if SLOTS.has(slot):
        selected[slot]=posmod(int(selected[slot])+direction,SLOTS[slot].size())
        apply_loadout(selected)
