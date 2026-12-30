export interface BillingProduct { id: string; title: string; gold: number; displayPrice: string; }
export interface PurchaseReceipt { receiptToken: string; transactionId: string; verified: boolean; productId: string; purchasedAt: number; }
export interface IBillingProvider {
  getProducts(): Promise<BillingProduct[]>;
  purchasePack(packId: string): Promise<PurchaseReceipt>;
  restorePurchases(): Promise<PurchaseReceipt[]>;
}
const PACKS: BillingProduct[] = [
  { id: 'small-reserve', title: 'Малый запас', gold: 120, displayPrice: '99 ₽ · тест' },
  { id: 'tactical-case', title: 'Тактический кейс', gold: 350, displayPrice: '249 ₽ · тест' },
  { id: 'army-crate', title: 'Армейский ящик', gold: 800, displayPrice: '499 ₽ · тест' },
  { id: 'commander-safe', title: 'Сейф командира', gold: 1800, displayPrice: '999 ₽ · тест' }
];
export class SandboxBillingProvider implements IBillingProvider {
  async getProducts(): Promise<BillingProduct[]> { return PACKS.map(pack => ({ ...pack })); }
  async purchasePack(packId: string): Promise<PurchaseReceipt> {
    const product = PACKS.find(pack => pack.id === packId);
    if (!product) throw new Error('Пакет не найден.');
    const accepted = window.confirm(`ТЕСТОВЫЙ РЕЖИМ ОПЛАТЫ\n\n${product.title}\n+${product.gold} золотых слитков\n${product.displayPrice}\n\nРеальное списание денег не выполняется. Подтвердить тестовое начисление?`);
    if (!accepted) throw new Error('Покупка отменена.');
    const receipt: PurchaseReceipt = {
      receiptToken: `sandbox-${crypto.randomUUID()}`,
      transactionId: `BT-TEST-${Date.now()}`,
      verified: false,
      productId: product.id,
      purchasedAt: Date.now()
    };
    const history = JSON.parse(localStorage.getItem('black_tide_test_receipts') ?? '[]') as PurchaseReceipt[];
    history.push(receipt);
    localStorage.setItem('black_tide_test_receipts', JSON.stringify(history));
    return receipt;
  }
  async restorePurchases(): Promise<PurchaseReceipt[]> {
    return JSON.parse(localStorage.getItem('black_tide_test_receipts') ?? '[]') as PurchaseReceipt[];
  }
}
