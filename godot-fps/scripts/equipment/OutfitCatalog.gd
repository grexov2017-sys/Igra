extends RefCounted
class_name BlackTideOutfitCatalog

static func all() -> Array[Dictionary]:
    return [
        {"id":"tactical_default","name":"Тактическая форма","description":"Штатная броня оперативника и защитное снаряжение.","style":"tactical"},
        {"id":"holiday_knit","name":"Новогодний джемпер","description":"Лёгкий красно-зелёный вязаный свитер с зимним орнаментом, без меха и тяжёлой верхней одежды.","style":"holiday"},
        {"id":"holiday_casual","name":"Праздничный casual","description":"Лёгкая зелёная куртка на молнии, красный шарф, тёмные брюки и вязаная шапка без меховой отделки.","style":"casual"},
        {"id":"business_classic","name":"Деловой костюм","description":"Тёмно-синий приталенный пиджак, светлая рубашка, галстук, классические брюки и туфли.","style":"business"}
    ]

static func get_by_id(outfit_id: String) -> Dictionary:
    for outfit in all():
        if str(outfit.id) == outfit_id:
            return outfit
    return all()[0]
