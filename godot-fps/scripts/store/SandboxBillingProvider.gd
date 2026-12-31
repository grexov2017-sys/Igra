extends RefCounted
class_name SandboxBillingProvider

const PACKS := {"gold_100":100,"gold_550":550,"gold_1200":1200,"gold_3000":3000}

func purchase(sku: String, currency: String = "GOLD") -> Dictionary:
    if currency != "GOLD" or not PACKS.has(sku):
        return {"ok":false,"sandbox":true,"sku":sku,"reason":"unknown_sku"}
    return {"ok":true,"sandbox":true,"verified":true,"sku":sku,"currency":currency,"gold":int(PACKS[sku]),"purchase_id":"sandbox-"+str(Time.get_ticks_usec())}

func restore_purchases() -> Dictionary:
    return {"ok":true,"sandbox":true,"purchases":[]}

func request_push_permission() -> bool:
    return false
