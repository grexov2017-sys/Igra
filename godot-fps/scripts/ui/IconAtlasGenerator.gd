extends RefCounted
class_name BlackTideIconAtlasGenerator
static var cache: Dictionary={}
static func icon_texture(key: String, tint: Color=Color(0.9,0.7,0.3)) -> Texture2D:
    var cache_key=key+"_"+str(tint)
    if cache.has(cache_key): return cache[cache_key]
    var image=Image.create(48,48,false,Image.FORMAT_RGBA8)
    image.fill(Color(0,0,0,0))
    var center=Vector2(24,24)
    for y in range(48):
        for x in range(48):
            var p=Vector2(x,y)
            var d=p.distance_to(center)
            if d<20:
                var edge=clampf(1.0-d/20.0,0.0,1.0)
                var light=0.65+0.35*(1.0-float(y)/255.0)
                image.set_pixel(x,y,Color(tint.r*light,tint.g*light,tint.b*light,0.92 if d<18 else 0.6))
    for i in range(8):
        var a=float(i)*PI/4.0
        var p1=center+Vector2(cos(a),sin(a))*6
        var p2=center+Vector2(cos(a),sin(a))*15
        _line(image,p1,p2,Color(0.04,0.08,0.12,0.95),5)
    image.generate_mipmaps()
    var texture=ImageTexture.create_from_image(image)
    cache[cache_key]=texture
    return texture
static func _line(image: Image,a: Vector2,b: Vector2,color: Color,width: int) -> void:
    var steps=int(a.distance_to(b))
    for i in range(steps+1):
        var p=a.lerp(b,float(i)/maxi(1,steps))
        for y in range(int(p.y)-width,int(p.y)+width+1):
            for x in range(int(p.x)-width,int(p.x)+width+1):
                if x>=0 and y>=0 and x<48 and y<48 and Vector2(x,y).distance_to(p)<=width:
                    image.set_pixel(x,y,color)
