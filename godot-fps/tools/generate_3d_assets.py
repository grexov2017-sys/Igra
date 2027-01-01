#!/usr/bin/env python3
"""Generate original BLACK TIDE glTF 2.0 weapon and attachment assets.
Uses only Python stdlib. Each GLB contains named, independently transformable
parts and PBR materials; geometry is deterministic by catalogue ID.
"""
from __future__ import annotations
import hashlib, json, math, os, random, struct, sys
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
OUT = ROOT / "assets" / "models" / "generated"
WEAPONS = {
    "assault": [f"BT-AR{i:02d}" for i in range(1,21)],
    "smg": [f"BT-SMG{i:02d}" for i in range(1,21)],
    "lmg": [f"BT-MG{i:02d}" for i in range(1,21)],
    "shotgun": [f"BT-SG{i:02d}" for i in range(1,21)],
    "sniper": [f"BT-SR{i:02d}" for i in range(1,21)],
    "sidearm": [f"BT-PT{i:02d}" for i in range(1,11)],
    "blade": [f"BT-BL{i:02d}" for i in range(1,11)],
}
ATTACHMENTS = {
    "optic": ["open_reflex","tube_red_dot","holographic","prism_2x","tactical_4x","variable_1_6x","sniper_8x","thermal"],
    "muzzle": ["suppressor_wrap","flash_hider_slots","recoil_brake","booster","monolithic_suppressor","crown_flash_hider"],
    "underbarrel": ["vertical_grip","angled_stop","laser_module","tactical_light","anpeq_module","bipod"],
    "magazine": ["steel_standard","polymer_window","coupled_pair","extended_45_60","double_drum"],
}
COLORS = [(0.20,0.27,0.31,1),(0.055,0.085,0.11,1),(0.12,0.36,0.38,1),(0.63,0.40,0.16,1)]

class GLB:
    def __init__(self, seed):
        self.rng=random.Random(seed); self.nodes=[]; self.meshes=[]; self.materials=[]
        self.views=[]; self.accessors=[]; self.binary=bytearray()
        material_specs=[
            ("BT_BlackenedSteel","blackened_steel",[.20,.27,.31,1],.82,.31),
            ("BT_CompositePolymer","composite_polymer",[.055,.085,.11,1],.12,.68),
            ("BT_TideCerakote","tide_cerakote",[.12,.36,.38,1],.55,.29),
            ("BT_AmberMarkings","amber_markings",[.63,.40,.16,1],.48,.35)]
        self.images=[]; self.textures=[]; self.samplers=[{"magFilter":9729,"minFilter":9987,"wrapS":10497,"wrapT":10497}]
        self.materials=[]
        for material_name,texture_name,color,metallic,roughness in material_specs:
            base=len(self.images)
            for suffix in ("albedo","normal","metallic_roughness"):
                filename=texture_name+"_"+suffix+".png"
                uri=Path(os.path.relpath(OUT/"textures"/filename,OUT)).as_posix()
                self.images.append({"name":material_name+"_"+suffix,"uri":uri,"mimeType":"image/png"})
                self.textures.append({"sampler":0,"source":len(self.images)-1})
            self.materials.append({
                "name":material_name,
                "pbrMetallicRoughness":{
                    "baseColorFactor":color,"baseColorTexture":{"index":base},
                    "metallicFactor":metallic,"roughnessFactor":roughness,
                    "metallicRoughnessTexture":{"index":base+2}},
                "normalTexture":{"index":base+1,"scale":0.7},
                "occlusionTexture":{"index":base+2,"strength":0.35}
            })
    def _accessor(self, data, component, typ, count, target, minv=None, maxv=None):
        while len(self.binary)%4: self.binary.append(0)
        offset=len(self.binary); self.binary.extend(data)
        vi=len(self.views); self.views.append({"buffer":0,"byteOffset":offset,"byteLength":len(data),"target":target})
        a={"bufferView":vi,"componentType":component,"count":count,"type":typ}
        if minv is not None: a["min"]=minv; a["max"]=maxv
        ai=len(self.accessors); self.accessors.append(a); return ai
    def add_box(self,name,center,size,mat=0,bevel=None):
        """Create a machined, edge-radiused solid instead of a razor-sharp cube.

        The bevel is real mesh geometry (four profile segments), not a material
        trick, so silhouettes and highlights survive export to Godot/glTF.
        """
        half=[max(0.0005,float(v)*.5) for v in size]
        radius=min(min(half)*.22, .018 if bevel is None else max(0.0,float(bevel)))
        cx,cy,cz=center
        if bevel is None and radius < 0.0001:
            radius=min(half)*.015
        steps=4
        faces=[
            ((1,0,0),(0,1,0),(0,0,1)),
            ((-1,0,0),(0,0,1),(0,1,0)),
            ((0,1,0),(0,0,1),(1,0,0)),
            ((0,-1,0),(1,0,0),(0,0,1)),
            ((0,0,1),(1,0,0),(0,1,0)),
            ((0,0,-1),(0,1,0),(1,0,0)),
        ]
        pos=[]; nor=[]; uv=[]; ind=[]
        inner=[max(0.0001,h-radius) for h in half]
        for face_n,u_axis,v_axis in faces:
            base=len(pos)
            u_index=next(k for k,value in enumerate(u_axis) if value)
            v_index=next(k for k,value in enumerate(v_axis) if value)
            for j in range(steps+1):
                vv=-half[v_index]+2*half[v_index]*j/steps
                for i in range(steps+1):
                    uu=-half[u_index]+2*half[u_index]*i/steps
                    raw=[face_n[k]*half[k]+u_axis[k]*uu+v_axis[k]*vv for k in range(3)]
                    delta=[raw[k]-max(-inner[k],min(inner[k],raw[k])) for k in range(3)]
                    length=math.sqrt(sum(q*q for q in delta)) or 1.0
                    normal=[q/length for q in delta]
                    point=[max(-inner[k],min(inner[k],raw[k]))+normal[k]*radius for k in range(3)]
                    pos.append([point[0]+cx,point[1]+cy,point[2]+cz])
                    nor.append(normal)
                    uv.append([i/steps,j/steps])
            for j in range(steps):
                for i in range(steps):
                    a=base+j*(steps+1)+i; b=a+1; d=a+steps+1; cc=d+1
                    ind.extend((a,b,cc,a,cc,d))
        self.add_mesh_node(name,pos,nor,uv,ind,mat)
    def add_cylinder(self,name,center,radius,length,mat=0,segments=20,axis="z"):
        pos=[]; nor=[]; uv=[]; ind=[]
        for i in range(segments+1):
            a=2*math.pi*i/segments; c=math.cos(a); s=math.sin(a)
            for end in (-.5,.5):
                p=[radius*c,radius*s,end*length]; n=[c,s,0]
                if axis=="y": p=[p[0],p[2],p[1]]; n=[n[0],0,n[1]]
                elif axis=="x": p=[p[2],p[1],-p[0]]; n=[0,n[1],-n[0]]
                p=[p[0]+center[0],p[1]+center[1],p[2]+center[2]]
                pos.append(p); nor.append(n); uv.append([i/segments,end+.5])
        for i in range(segments):
            a=i*2; ind += [a,a+1,a+3,a,a+3,a+2]
        self.add_mesh_node(name,pos,nor,uv,ind,mat)
    def add_mesh_node(self,name,pos,nor,uv,ind,mat):
        pb=b"".join(struct.pack("<3f",*v) for v in pos)
        nb=b"".join(struct.pack("<3f",*v) for v in nor)
        ub=b"".join(struct.pack("<2f",*v) for v in uv)
        ib=b"".join(struct.pack("<H",v) for v in ind)
        pa=self._accessor(pb,5126,"VEC3",len(pos),34962,[min(v[i] for v in pos) for i in range(3)],[max(v[i] for v in pos) for i in range(3)])
        na=self._accessor(nb,5126,"VEC3",len(nor),34962)
        ua=self._accessor(ub,5126,"VEC2",len(uv),34962)
        ia=self._accessor(ib,5123,"SCALAR",len(ind),34963)
        mi=len(self.meshes); self.meshes.append({"name":name,"primitives":[{"attributes":{"POSITION":pa,"NORMAL":na,"TEXCOORD_0":ua},"indices":ia,"material":mat}]})
        ni=len(self.nodes); self.nodes.append({"name":name,"mesh":mi})
        return ni
    def add_empty(self,name,translation=(0,0,0)):
        i=len(self.nodes); self.nodes.append({"name":name,"translation":list(translation)}); return i
    def build(self,path):
        while len(self.binary)%4:self.binary.append(0)
        for image in self.images:
            filename=Path(image["uri"]).name
            image["uri"]=Path(os.path.relpath(OUT/"textures"/filename,path.parent)).as_posix()
        gltf={"asset":{"version":"2.0","generator":"BLACK TIDE WeaponForge 1.1 PBR"},"scene":0,"scenes":[{"nodes":list(range(len(self.nodes)))}],"nodes":self.nodes,"meshes":self.meshes,"materials":self.materials,"images":self.images,"textures":self.textures,"samplers":self.samplers,"buffers":[{"byteLength":len(self.binary)}],"bufferViews":self.views,"accessors":self.accessors}
        js=json.dumps(gltf,separators=(",",":"),ensure_ascii=False).encode()
        while len(js)%4: js+=b" "
        binchunk=bytes(self.binary)
        total=12+8+len(js)+8+len(binchunk)
        out=struct.pack("<4sII",b"glTF",2,total)+struct.pack("<I4s",len(js),b"JSON")+js+struct.pack("<I4s",len(binchunk),b"BIN\x00")+binchunk
        path.parent.mkdir(parents=True,exist_ok=True); path.write_bytes(out)

def weapon_asset(wid,category,index):
    g=GLB(int.from_bytes(hashlib.sha256(wid.encode()).digest()[:4], "little")); r=g.rng
    g.add_empty("Root")
    if category=="blade":
        g.add_box("Blade_TaperedCore",(0,.02,-.40),(.055,.035,.68),0)
        g.add_box("Blade_Fuller",(0,.041,-.40),(.012,.006,.52),2)
        g.add_cylinder("Guard",(0,0,-.02),.12,.035,0,24,"x")
        g.add_box("WrappedGrip",(0,0,.16),(.085,.09,.26),1)
    else:
        bull=category in ("assault","smg") and index%5==1
        g.add_box("Receiver_Main",(0,0,-.12),(.18,.16,.48),0)
        g.add_box("Receiver_Upper",(0,.10,-.15),(.16,.055,.52),1)
        g.add_cylinder("Barrel",(0,.015,-.58),.035,.62,0,24)
        g.add_box("Handguard",(0,0,-.43),(.20,.13,.36),1 if index%2 else 0)
        if category=="lmg":
            g.add_box("BeltCover",(0,.13,-.10),(.22,.09,.26),0)
            for j in range(10): g.add_box("BeltLink_%02d"%j,(-.13+j*.028,.19,-.12),(.027,.018,.075),3 if j%3==0 else 0)
            g.add_box("AmmoBox",(.18,-.05,-.10),(.22,.22,.20),1)
            g.add_box("BipodLeft",(-.07,-.19,-.48),(.025,.25,.04),0)
            g.add_box("BipodRight",(.07,-.19,-.48),(.025,.25,.04),0)
        elif category=="shotgun":
            g.add_cylinder("TubeMagazine",(0,-.105,-.43),.035,.54,1,20)
            g.add_box("PumpSlide",(0,-.02,-.40),(.19,.12,.19),2)
            if index%5==3:
                g.add_cylinder("BarrelSecond",(.07,.015,-.58),.03,.62,0,20)
        elif category=="sniper":
            g.add_box("SkeletonStock",(0,-.015,.30),(.16,.14,.42),1)
            g.add_cylinder("HeavyFlutedBarrel",(0,.02,-.68),.048,.82,0,28)
            g.add_cylinder("MuzzleBrake",(0,.02,-1.10),.07,.15,0,24)
            g.add_cylinder("ScopeTube",(0,.19,-.20),.055,.34,1,24)
            g.add_cylinder("ScopeLens",(0,.19,-.39),.047,.015,2,24)
            g.add_box("AdjustableCheek",(0,.12,.32),(.14,.08,.23),2)
        elif category=="sidearm":
            g.add_box("Slide",(0,.10,-.16),(.14,.09,.38),0)
            g.add_box("PistolGrip",(0,-.13,.02),(.12,.25,.14),1)
            g.add_cylinder("Trigger",(0,-.04,-.01),.025,.04,3,12,"x")
        else:
            g.add_box("Stock",(0,-.015,.32),(.16,.14,.38),1)
            g.add_box("PistolGrip",(0,-.14,.12),(.11,.23,.12),1)
            if bull:
                g.add_box("BullpupRearHousing",(0,-.015,.25),(.20,.18,.28),2)
            else:
                g.add_box("GasTube",(0,.105,-.38),(.055,.045,.36),0)
            g.add_box("Magazine",(0,-.19,-.02),(.12,.28,.16),1)
        for j in range(7):
            g.add_box("RailTooth_%02d"%j,(0,.105,-.35+j*.055),(.19,.018,.018),0)
        g.add_box("TriggerGuard",(0,-.13,.04),(.13,.02,.12),0)
    # Original surface-construction pass: layered machined panels, tactile interfaces,
    # recessed fasteners, heat management and distinct silhouette accents per family.
    if category != "blade":
        # Receiver side plates are inset from the silhouette and carry independent
        # material breaks so the receiver reads as assembled metal, not one block.
        for side in (-1, 1):
            g.add_box("Receiver_SidePlate_%s" % ("L" if side < 0 else "R"),
                      (side*.093, .008, -.13), (.012, .105, .31), 2 if index % 4 == 0 else 0, .006)
            g.add_box("Receiver_ServiceSeam_%s" % ("L" if side < 0 else "R"),
                      (side*.101, .025, -.13), (.004, .004, .24), 3, .001)
            for k in range(3):
                g.add_cylinder("Receiver_T25_%s_%02d" % ("L" if side < 0 else "R", k),
                               (side*.105, .045, -.25+k*.105), .009, .008, 3, 12, "x")
        # A layered front sight and protected rear sight are separate moving parts.
        if category not in ("sniper", "sidearm"):
            g.add_box("FrontSight_Base", (0, .18, -.69), (.085, .035, .075), 0, .008)
            g.add_box("FrontSight_Post", (0, .215, -.69), (.018, .055, .018), 3, .004)
            g.add_box("RearSight_Housing", (0, .18, -.02), (.10, .045, .09), 0, .008)
            g.add_box("RearSight_Notch", (0, .205, -.02), (.035, .008, .035), 1, .002)
        # Grip and stock tactile geometry; distinct materials create rubber overmould.
        if category not in ("sniper", "blade"):
            for side in (-1, 1):
                for rib in range(6):
                    g.add_box("Grip_Checkering_%s_%02d" % ("L" if side < 0 else "R", rib),
                              (side*.064, -.16, .025+rib*.018), (.008, .012, .012), 0, .002)
        if category in ("assault", "smg", "lmg", "sniper"):
            g.add_box("Stock_RecoilPad", (0, -.015, .515), (.17, .15, .035), 2, .012)
            for rib in range(5):
                g.add_box("Stock_PadGroove_%02d" % rib,
                          (-.055+rib*.027, -.015, .535), (.008, .085, .006), 0, .002)
        # Barrel crown and gas-system fittings are modelled as discrete turned parts.
        if category not in ("blade", "sidearm"):
            g.add_cylinder("Barrel_ShoulderRing", (0, .015, -.84), .043, .025, 2, 28)
            g.add_cylinder("Muzzle_Crown", (0, .015, -.91), .041, .035, 0, 28)
            if category in ("assault", "smg"):
                g.add_cylinder("GasBlock", (0, .105, -.59), .052, .10, 0, 20)
                g.add_cylinder("GasRegulator", (.055, .105, -.59), .018, .035, 3, 16, "x")
        if category == "sidearm":
            g.add_box("Pistol_Beavertail", (0, -.12, .105), (.13, .075, .075), 2, .018)
            g.add_box("Pistol_TriggerShoe", (0, -.055, -.035), (.035, .025, .055), 3, .006)
            g.add_box("Pistol_MagBaseplate", (0, -.265, .02), (.14, .025, .17), 0, .006)
        elif category == "shotgun":
            g.add_box("Shotgun_HeatShield", (0, .105, -.45), (.17, .035, .39), 2, .012)
            for k in range(7):
                g.add_box("Shotgun_HeatSlot_%02d" % k, (.087, .126, -.59+k*.045), (.008, .012, .022), 1, .002)
            g.add_box("Shotgun_ShellCarrier", (.12, -.015, -.10), (.045, .19, .23), 0, .008)
            for k in range(5):
                g.add_cylinder("Shotgun_ShellRim_%02d" % k, (.15, -.085+k*.035, -.10), .022, .012, 3, 16, "x")
        elif category == "sniper":
            g.add_box("Sniper_HandStop", (0, -.12, -.43), (.11, .10, .12), 2, .018)
            g.add_box("Sniper_CheekPad", (0, .105, .34), (.15, .035, .19), 2, .012)
            g.add_cylinder("Sniper_Turret_Left", (.105, .19, -.20), .045, .065, 0, 24, "x")
            g.add_cylinder("Sniper_Turret_Top", (0, .255, -.20), .04, .055, 3, 24, "y")
        elif category == "blade":
            # Tang, guard collars and segmented grip wrap give each blade a crafted,
            # serviceable construction rather than a single primitive silhouette.
            g.add_box("Blade_Tang", (0, .0, .12), (.045, .045, .25), 0, .008)
            for k in range(8):
                g.add_box("Blade_Grip_Wrap_%02d" % k,
                          (0, .048, .055+k*.025), (.092, .012, .012), 3, .003)
            g.add_cylinder("Blade_Guard_Collar", (0, 0, .025), .065, .035, 2, 24)
    # Blade construction is a separate family: it must run outside the
    # firearm-only detail block above so every BT-BL model receives these parts.
    if category == "blade":
        g.add_box("Blade_Tang", (0, .0, .12), (.045, .045, .25), 0, .008)
        for k in range(8):
            g.add_box("Blade_Grip_Wrap_%02d" % k,
                      (0, .048, .055+k*.025), (.092, .012, .012), 3, .003)
        g.add_cylinder("Blade_Guard_Collar", (0, 0, .025), .065, .035, 2, 24)
    # End of authored weapon surface pass.
    # Fine mechanical detailing shared by the catalogue: controls, fasteners and service panels.
    if category != "blade":
        for side in (-1, 1):
            for z in (-.29, -.08):
                g.add_cylinder("Receiver_TorxFastener_%s_%s" % ("L" if side < 0 else "R", str(z).replace("-", "m").replace(".", "p")), (side*.094, .045, z), .012, .012, 3, 12, "x")
            g.add_cylinder("Receiver_PivotPin_%s" % ("L" if side < 0 else "R"), (side*.094, -.015, .105), .018, .012, 0, 16, "x")
        g.add_box("EjectionPort_Recess", (.096, .035, -.205), (.012, .065, .13), 1)
        g.add_box("EjectionPort_Cover", (.104, .035, -.205), (.008, .047, .105), 0)
        g.add_box("ChargingHandle", (-.105, .105, -.075), (.055, .035, .075), 3)
        g.add_cylinder("FireSelector_Axle", (.101, -.035, .055), .025, .014, 0, 16, "x")
        g.add_box("FireSelector_Lever", (.112, -.035, .085), (.025, .018, .065), 3)
        g.add_box("SerialPlate", (.0, .084, -.015), (.095, .008, .045), 2)
        for j in range(5):
            g.add_box("Handguard_Vent_%02d" % j, (.0, .068, -.52+j*.045), (.105, .008, .012), 0)
        for side in (-1, 1):
            g.add_box("Grip_TexturePanel_%s" % ("L" if side < 0 else "R"), (side*.061, -.145, .105), (.008, .115, .085), 0)
            for j in range(4):
                g.add_box("Grip_Rib_%s_%02d" % ("L" if side < 0 else "R", j), (side*.067, -.145, .072+j*.021), (.008, .008, .012), 3)
    # Signature BLACK TIDE energy systems: geometry is authored here, not sourced externally.
    signature = {"BT-SR12":"cryo", "BT-SMG10":"arc", "BT-SG18":"thermal", "BT-MG04":"corrosion", "BT-AR09":"pulse"}.get(wid, "")
    if signature == "cryo":
        g.add_box("Cryo_InsulatedReservoir", (0.15, .02, -.24), (.16, .22, .34), 2)
        g.add_cylinder("Cryo_CoolantCell", (.15, .02, -.24), .075, .29, 3, 24)
        for j in range(5): g.add_cylinder("Cryo_HeatExchangerFin_%02d" % j, (0, .02, -.42-j*.065), .060, .018, 2, 28)
        g.add_cylinder("Cryo_MuzzleFocusingRing", (0, .015, -1.02), .082, .045, 2, 32)
        g.add_box("Cryo_PressureGauge", (.24, .12, -.18), (.055, .07, .12), 3)
        g.add_empty("FX_CryoMuzzle"); g.add_empty("FX_CryoImpact")
    elif signature == "arc":
        g.add_box("Arc_CapacitorHousing", (.15, .08, -.22), (.16, .18, .32), 0)
        for j in range(4): g.add_cylinder("Arc_InductionCoil_%02d" % j, (.15, .08, -.34+j*.075), .065, .035, 2, 24)
        g.add_box("Arc_ChargeWindow", (.235, .08, -.22), (.012, .10, .22), 3)
        g.add_empty("FX_ArcMuzzle"); g.add_empty("FX_ArcImpact")
    elif signature == "thermal":
        g.add_box("Thermal_EmitterCore", (.13, .06, -.36), (.15, .17, .30), 3)
        for j in range(6): g.add_box("Thermal_RadiatorFin_%02d" % j, (.13, .06, -.48+j*.045), (.20, .025, .018), 0)
        g.add_cylinder("Thermal_FocusingCrown", (0, .015, -.99), .095, .065, 3, 32)
        g.add_empty("FX_ThermalMuzzle"); g.add_empty("FX_ThermalImpact")
    elif signature == "corrosion":
        g.add_box("Corrosion_SealedReservoir", (.16, -.01, -.20), (.18, .24, .31), 2)
        g.add_cylinder("Corrosion_PressureCanister", (.16, -.01, -.20), .085, .28, 3, 24)
        g.add_box("Corrosion_DoseMeter", (.255, .10, -.18), (.035, .07, .10), 0)
        g.add_cylinder("Corrosion_DeliveryNozzle", (.08, -.03, -.73), .055, .16, 3, 20)
        g.add_empty("FX_CorrosionMuzzle"); g.add_empty("FX_CorrosionImpact")
    elif signature == "pulse":
        g.add_box("Pulse_EmitterHousing", (.14, .09, -.20), (.18, .19, .30), 0)
        for j in range(3): g.add_cylinder("Pulse_ResonatorRing_%02d" % j, (0, .02, -.84-j*.055), .075+j*.012, .022, 2, 32)
        g.add_box("Pulse_ChargeIndicator", (.24, .10, -.20), (.012, .08, .20), 3)
        g.add_empty("FX_PulseMuzzle"); g.add_empty("FX_PulseImpact")
    for node in ("bolt","magazine","trigger","pump_slide","belt_feed","charm_anchor"):
        g.add_empty(node)
    g.build(OUT / (wid + ".glb"))

def prototype_asset(wid, archetype):
    """Build three original high-detail BLACK TIDE experimental weapon prototypes."""
    seed = int.from_bytes(hashlib.sha256(wid.encode()).digest()[:4], "little")
    g = GLB(seed)
    if archetype == "rail":
        # TRITON — long magnetic accelerator with insulated twin rails.
        g.add_box("Triton_MainReceiver", (0, 0, -.18), (.34, .30, .76), 0, .035)
        g.add_box("Triton_UpperSpine", (0, .19, -.22), (.16, .12, 1.10), 2)
        g.add_box("Triton_LeftRail", (-.14, .12, -.77), (.055, .10, 1.12), 0)
        g.add_box("Triton_RightRail", (.14, .12, -.77), (.055, .10, 1.12), 0)
        for i in range(7):
            z = -.30 - i * .145
            g.add_cylinder("Triton_InductionCoil_%02d" % i, (0, .22, z), .105, .045, 3 if i % 3 == 0 else 2, 28)
        g.add_box("Triton_CapacitorPack", (0, -.20, -.04), (.28, .22, .38), 1)
        g.add_box("Triton_ChargeGlass", (.18, -.07, -.03), (.012, .12, .23), 3)
        g.add_cylinder("Triton_MuzzleCrown", (0, .12, -1.34), .16, .11, 3, 32)
        g.add_box("Triton_BipodHinge", (0, -.27, -.55), (.22, .08, .20), 0)
        g.add_empty("FX_TritonMuzzle"); g.add_empty("FX_TritonCharge"); g.add_empty("FX_TritonImpact")
    elif archetype == "stealth":
        # WRAITH — suppressed compact carbine with shrouded emitter and side battery.
        g.add_box("Wraith_Receiver", (0, 0, -.12), (.30, .26, .72), 1, .035)
        g.add_box("Wraith_UpperShroud", (0, .16, -.46), (.22, .13, .82), 0)
        g.add_cylinder("Wraith_IntegralSuppressor", (0, .04, -1.00), .105, .52, 1, 32)
        for i in range(5):
            g.add_cylinder("Wraith_SuppressorPort_%02d" % i, (0, .04, -.80-i*.075), .112, .018, 2, 32)
        g.add_box("Wraith_SideBattery", (.20, -.02, -.18), (.13, .20, .34), 2)
        g.add_box("Wraith_StatusStrip", (.272, .02, -.17), (.012, .055, .24), 3)
        g.add_box("Wraith_Grip", (0, -.28, .04), (.16, .31, .19), 1)
        g.add_cylinder("Wraith_EmitterLens", (0, .06, -1.29), .075, .035, 2, 28)
        g.add_empty("FX_WraithMuzzle"); g.add_empty("FX_WraithCloak"); g.add_empty("FX_WraithImpact")
    elif archetype == "rotary":
        # TEMPEST — rotary shock cannon with exposed induction drum and cooling cage.
        g.add_box("Tempest_MainBody", (0, 0, -.08), (.40, .34, .58), 0, .035)
        g.add_cylinder("Tempest_RotorHub", (0, .02, -.57), .17, .24, 2, 32)
        for i in range(6):
            a = math.tau * i / 6
            x, y = math.cos(a) * .19, .02 + math.sin(a) * .19
            g.add_cylinder("Tempest_EmitterBarrel_%02d" % i, (x, y, -1.03), .065, .92, 0, 20)
            g.add_cylinder("Tempest_InductionRing_%02d" % i, (x, y, -.70), .078, .035, 3, 20)
        g.add_cylinder("Tempest_FrontShroud", (0, .02, -1.48), .29, .16, 1, 36)
        g.add_box("Tempest_CoolantTank", (.27, -.08, -.12), (.18, .24, .38), 2)
        g.add_box("Tempest_HeatSink", (-.25, .02, -.18), (.12, .28, .42), 0)
        g.add_empty("FX_TempestMuzzle"); g.add_empty("FX_TempestArc"); g.add_empty("FX_TempestImpact")
    else:
        raise ValueError("Unknown prototype archetype: " + archetype)
    for node in ("bolt", "magazine", "trigger", "charm_anchor"):
        g.add_empty(node)
    g.build(OUT / (wid + ".glb"))


def attachment_asset(kind,name,index):
    g=GLB(int.from_bytes(hashlib.sha256((kind+name).encode()).digest()[:4], "little"))
    if kind=="optic":
        g.add_cylinder("OpticTube",(0,0,0),.055,.25,1,24)
        g.add_cylinder("FrontLens",(0,0,-.13),.048,.012,2,24)
        g.add_cylinder("RearLens",(0,0,.13),.048,.012,2,24)
        g.add_box("Mount",(0,-.07,0),(.13,.055,.18),0)
        if index>=3:g.add_box("Sunshade",(0,0,-.20),(.13,.13,.09),1)
    elif kind=="muzzle":
        g.add_cylinder("MuzzleBody",(0,0,0),.06,.30+index*.018,0,24)
        for i in range(4+index%3):g.add_cylinder("ThermalBand_%d"%i,(0,0,-.14+i*.055),.064,.012,1,24)
    elif kind=="underbarrel":
        g.add_box("AccessoryBody",(0,0,0),(.16,.09,.22),1)
        if index in (2,4):g.add_cylinder("LaserEmitter",(.06,0,-.08),.025,.03,2,20)
        if index==5:
            g.add_box("BipodLegL",(-.07,-.13,-.04),(.025,.24,.03),0);g.add_box("BipodLegR",(.07,-.13,-.04),(.025,.24,.03),0)
    else:
        g.add_box("MagazineShell",(0,-.11,0),(.14,.24+index*.012,.16),1)
        if index==1:g.add_box("TransparentWindow",(.073,-.1,0),(.008,.16,.10),2)
        if index==2:g.add_box("CoupledMagazine",(.14,-.11,0),(.14,.24,.16),1)
        if index==4:
            g.add_cylinder("DrumLeft",(-.09,-.10,0),.12,.09,1,24,"x");g.add_cylinder("DrumRight",(.09,-.10,0),.12,.09,1,24,"x")
    # Attachment-specific machining: knurling, fasteners, vents and tactile controls.
    if kind == "optic":
        for z in (-.105, .105):
            g.add_cylinder("Optic_RetainingRing_" + str(z).replace("-", "m").replace(".", "p"), (0, 0, z), .061, .022, 3, 32)
        g.add_cylinder("Optic_WindageTurret", (.075, 0, .015), .035, .075, 0, 20, "x")
        g.add_cylinder("Optic_ElevationTurret", (0, .075, .015), .035, .075, 0, 20, "y")
        for side in (-1, 1):
            g.add_cylinder("Optic_MountBolt_" + str(side), (side*.047, -.102, 0), .012, .012, 3, 12, "x")
    elif kind == "muzzle":
        for j in range(6):
            a = math.tau*j/6
            g.add_box("Muzzle_Vent_%02d" % j, (.058*math.cos(a), .058*math.sin(a), -.035), (.018, .018, .055), 2)
        for z in (-.11, .11):
            g.add_cylinder("Muzzle_LockRing_" + str(z), (0, 0, z), .068, .018, 3, 28)
    elif kind == "underbarrel":
        g.add_box("Accessory_PicatinnyClamp", (0, .065, .015), (.19, .035, .12), 0)
        for side in (-1, 1):
            g.add_cylinder("Accessory_ClampBolt_" + str(side), (side*.075, .09, .015), .014, .02, 3, 12, "x")
        for j in range(4):
            g.add_box("Accessory_GripRib_%02d" % j, (0, -.052, -.07+j*.045), (.17, .012, .012), 0)
    else:
        for side in (-1, 1):
            g.add_box("Magazine_ReinforcementRail_" + str(side), (side*.075, -.11, 0), (.012, .17, .10), 0)
            g.add_cylinder("Magazine_BaseplatePin_" + str(side), (side*.055, -.245-index*.006, 0), .012, .012, 3, 12, "x")
        for j in range(5):
            g.add_box("Magazine_WitnessMark_%02d" % j, (.076, -.19+j*.035, .0), (.006, .012, .028), 3)
    g.build(OUT/"attachments"/(kind+"_"+name+".glb"))

def main():
    OUT.mkdir(parents=True,exist_ok=True)
    total=0
    for cat,ids in WEAPONS.items():
        for i,wid in enumerate(ids,1):
            weapon_asset(wid,cat,i)
            total+=1
    prototypes = {"BT-XR01": "rail", "BT-XR02": "stealth", "BT-XR03": "rotary"}
    for wid, archetype in prototypes.items():
        prototype_asset(wid, archetype)
        total += 1
    for kind,names in ATTACHMENTS.items():
        for i,name in enumerate(names):
            attachment_asset(kind,name,i);total+=1
    manifest={"generator":"BLACK TIDE WeaponForge GLB","format":"glTF 2.0 binary","weapons":sum(map(len,WEAPONS.values())),"attachments":sum(map(len,ATTACHMENTS.values())),"prototypes":3,"total":total,"weapon_ids":[x for v in WEAPONS.values() for x in v],"attachment_ids":[k+"_"+n for k,v in ATTACHMENTS.items() for n in v]}
    (OUT/"manifest.json").write_text(json.dumps(manifest,indent=2),encoding="utf-8")
    print("BLACK TIDE GLB GENERATION PASSED: %d models (%d weapons, %d attachments, %d prototypes)"%(total,manifest["weapons"],manifest["attachments"],manifest["prototypes"]))
if __name__=="__main__":main()
