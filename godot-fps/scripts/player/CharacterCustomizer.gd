extends Node3D
class_name BlackTideCustomizer
const MeshGen = preload("res://scripts/world/DetailedMeshGenerator.gd")
const RigBuilder = preload("res://scripts/player/CharacterRigBuilder.gd")
const GearCatalog = preload("res://scripts/equipment/GearCatalog.gd")
const GearFactory = preload("res://scripts/equipment/GearMeshFactory.gd")
const OutfitCatalog = preload("res://scripts/equipment/OutfitCatalog.gd")
const SLOTS={"head":["Helmet","Balaclava","Respirator","NVG","Carbon mask","Hood","Headset","Gas mask"],"vest":["Light rig","Assault vest","Sniper rig","Belt","Plates","Recon rig"],"gloves":["Kevlar","Leather","Carbon","Winter","Assault","Fingerless"],"suit":["Urban","Forest","Desert","Black","Arctic","Gold","Graphite","Grey"]}
var selected={"head":0,"vest":0,"gloves":0,"suit":1}
var model: Node3D
var render_root: Node3D
var external_model=false
var selected_outfit_id := "tactical_default"
func _ready() -> void:
    var loader=get_node_or_null("/root/BlackTide/AssetLoader") as BlackTideAssetLoader
    model=loader.instantiate_model_or_fallback("operator") if loader else Node3D.new()
    external_model=bool(model.get_meta("external_asset",false))
    if not external_model:
        model.queue_free()
        model = RigBuilder.build_operator(int(selected.suit))
    model.name="OperatorModel"
    if external_model: model.scale=Vector3.ONE*0.55
    add_child(model)
    if external_model:
        var animation_player=model.find_child("AnimationPlayer",true,false) as AnimationPlayer
        if animation_player:
            var animations=animation_player.get_animation_list()
            if animations.size()>0:
                animation_player.play("Idle" if animation_player.has_animation("Idle") else animations[0])
    if external_model:
        render_root=Node3D.new()
        render_root.name="LoadoutAttachments"
        model.add_child(render_root)
    else:
        render_root=Node3D.new()
        render_root.name="LoadoutAttachments"
        model.add_child(render_root)
    apply_loadout(selected)
    apply_costume(selected_outfit_id)
func apply_loadout(loadout: Dictionary) -> void:
    for slot in SLOTS:
        if loadout.has(slot): selected[slot]=clampi(int(loadout[slot]),0,SLOTS[slot].size()-1)
    if not is_instance_valid(render_root): return
    if not external_model:
        model.set_meta("selected_loadout",selected.duplicate(true))
        return
    for child in render_root.get_children(): child.queue_free()
    var colors=[Color(0.16,0.22,0.18),Color(0.25,0.29,0.27),Color(0.48,0.38,0.24),Color(0.07,0.09,0.1),Color(0.68,0.72,0.72),Color(0.56,0.42,0.19),Color(0.18,0.2,0.22),Color(0.35,0.38,0.33)]
    if not external_model:
        _part("Torso",Vector3(0,1.2,0),Vector3(0.7,0.8,0.35),colors[selected.suit])
        _part("Head",Vector3(0,1.9,0),Vector3(0.34,0.38,0.32),Color(0.55,0.43,0.34))
        for side in [-1.0,1.0]:
            _part("Arm",Vector3(side*0.47,1.25,0),Vector3(0.22,0.7,0.25),colors[selected.suit])
            _part("Leg",Vector3(side*0.19,0.48,0),Vector3(0.25,0.76,0.29),colors[selected.suit].darkened(0.12))
    _part("Vest",Vector3(0,1.25,-0.02),Vector3(0.72,0.55,0.38),colors[selected.vest%8])
    _part("Headgear",Vector3(0,2.08,0),Vector3(0.4,0.16,0.4),colors[(selected.head+2)%8])
    for side in [-1.0,1.0]:
        _part("Glove",Vector3(side*0.49,0.84,0),Vector3(0.23,0.22,0.25),colors[selected.gloves%8])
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
    render_root.add_child(node)
func cycle_slot(slot: String,direction:=1) -> void:
    if SLOTS.has(slot):
        selected[slot]=posmod(int(selected[slot])+direction,SLOTS[slot].size())
        apply_loadout(selected)

func apply_catalog_loadout(mask_index: int, vest_index: int, glove_index: int) -> void:
    if not is_instance_valid(render_root):
        return
    var masks: Array[Dictionary] = GearCatalog.masks()
    var gloves: Array[Dictionary] = GearCatalog.gloves()
    if masks.is_empty() or gloves.is_empty():
        return
    var mask: Dictionary = masks[posmod(mask_index,masks.size())]
    var glove: Dictionary = gloves[posmod(glove_index,gloves.size())]
    for child in render_root.get_children():
        child.queue_free()
    var mask_node: Node3D = GearFactory.create_mask(mask)
    mask_node.name = "SelectedMask"
    mask_node.position = Vector3(0,1.78,-0.2)
    mask_node.scale = Vector3.ONE*0.8
    mask_node.visible = not face_mask_removed
    render_root.add_child(mask_node)
    var vest_material := MeshGen.material_for("selected_vest_%d" % posmod(vest_index,8),Color(0.08+float(posmod(vest_index,4))*0.025,0.12,0.1),0.48,0.62)
    var vest := MeshGen.beveled_block(Vector3(0.52,0.5,0.15),vest_material,0.04)
    vest.name = "SelectedArmorVest"
    vest.position = Vector3(0,1.2,-0.21)
    render_root.add_child(vest)
    var glove_node: Node3D = GearFactory.create_gloves(glove)
    glove_node.name = "SelectedGloves"
    glove_node.position = Vector3(0,0.92,-0.02)
    glove_node.scale = Vector3.ONE*0.9
    render_root.add_child(glove_node)
    model.set_meta("equipped_mask",str(mask.get("id","")))
    model.set_meta("equipped_gloves",str(glove.get("id","")))
    model.set_meta("equipped_vest",vest_index)


func apply_costume(outfit_id: String) -> void:
    selected_outfit_id = outfit_id
    if not is_instance_valid(model):
        return
    var skeleton := model.find_child("OperatorSkeleton",true,false) as Skeleton3D
    if skeleton == null:
        return
    var outfit: Dictionary = OutfitCatalog.get_by_id(outfit_id)
    RigBuilder.apply_costume(skeleton,str(outfit.get("id","holiday_knit")))
    model.set_meta("equipped_costume",str(outfit.get("id","holiday_knit")))
    model.set_meta("equipped_costume_name",str(outfit.get("name","Костюм")))

var face_mask_removed := false

func toggle_face_mask() -> bool:
    if not is_instance_valid(model):
        return false
    var mask := model.find_child("SelectedMask", true, false) as Node3D
    if mask == null:
        return false
    mask.visible = not mask.visible
    face_mask_removed = not mask.visible
    model.set_meta("face_mask_removed", face_mask_removed)
    return face_mask_removed

func set_facial_expression(expression_name: String, strength: float = 0.65) -> bool:
    if not is_instance_valid(model):
        return false
    var facial := model.find_child("FacialExpressionController", true, false)
    if facial == null or not facial.has_method("set_expression"):
        return false
    facial.call("set_expression", expression_name, strength)
    return true
