extends IBillingProvider
class_name BlackTideMockBilling
const PACKS={"gold_100":100,"gold_550":550,"gold_1200":1200}
func purchase_gold(sku: String) -> Dictionary:
    if not PACKS.has(sku): return {"ok":false}
    return {"ok":true,"sku":sku,"gold":PACKS[sku],"mode":"sandbox"}
