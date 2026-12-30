import type { BillingProduct, IBillingProvider } from '../services/BillingAdapter';
import { SandboxBillingProvider } from '../services/BillingAdapter';
import { LocalGuestAuthProvider, type AuthProfile } from '../services/AuthAdapter';
import { createCamoPreviewCanvas } from '../graphics/WeaponCamoGenerator';
export type StoreTab = 'weapons' | 'skins' | 'operators' | 'bank';
export interface StoreItem { id: string; title: string; category: string; rarity: string; price: number; currency: 'credits' | 'gold'; level: number; description: string; weapon?: string; }
const ITEMS: StoreItem[] = [
  { id:'ar17',title:'AR-17 «Рубеж»',category:'Штурмовые',rarity:'Обычный',price:0,currency:'credits',level:1,description:'Сбалансированная платформа для ближнего и среднего боя.',weapon:'ar17' },
  { id:'sr50',title:'SR-50 «Дозор»',category:'Снайперские',rarity:'Редкий',price:900,currency:'credits',level:3,description:'Точная винтовка для дальних дистанций.',weapon:'sr50' },
  { id:'px9',title:'PX-9 «Компакт»',category:'Пистолеты',rarity:'Обычный',price:350,currency:'credits',level:1,description:'Лёгкое резервное оружие.',weapon:'pistol9' },
  { id:'m9',title:'M9 «Клинок»',category:'Ножи',rarity:'Редкий',price:500,currency:'credits',level:2,description:'Тактический нож с матовым покрытием.',weapon:'combat-knife' },
  { id:'forest',title:'Лесной контур',category:'Базовые',rarity:'Обычный',price:180,currency:'credits',level:1,description:'Матовый природный рисунок.' },
  { id:'desert',title:'Песчаный след',category:'Базовые',rarity:'Обычный',price:180,currency:'credits',level:1,description:'Пустынная палитра для сухого климата.' },
  { id:'urban',title:'Городской цифровой',category:'Базовые',rarity:'Редкий',price:420,currency:'credits',level:2,description:'Цифровой городской камуфляж.' },
  { id:'tiger',title:'Тигровая сетка',category:'Тактические',rarity:'Редкий',price:650,currency:'credits',level:3,description:'Контрастный авторский узор.' },
  { id:'geometry',title:'Геометрия',category:'Тактические',rarity:'Эпический',price:900,currency:'credits',level:4,description:'Многоугольный тактический рисунок.' },
  { id:'carbon',title:'Карбон',category:'Тактические',rarity:'Эпический',price:1200,currency:'credits',level:5,description:'Тёмное плетение с металлическими рёбрами.' },
  { id:'gold',title:'Золотой карбон',category:'Мастерские',rarity:'Легендарный',price:240,currency:'gold',level:4,description:'Тёплый металлический блеск.' },
  { id:'platinum',title:'Платина',category:'Мастерские',rarity:'Эпический',price:180,currency:'gold',level:4,description:'Холодное полированное покрытие.' },
  { id:'crystal',title:'Кристалл',category:'Мастерские',rarity:'Легендарный',price:320,currency:'gold',level:6,description:'Светлая кристаллическая отделка.' },
  { id:'neon',title:'Неон',category:'Мастерские',rarity:'Легендарный',price:280,currency:'gold',level:5,description:'Контрастные светящиеся акценты.' },
  { id:'vector',title:'Штурмовик «Вектор»',category:'Оперативники',rarity:'Редкий',price:700,currency:'credits',level:2,description:'Усиленный бронежилет и универсальная экипировка.' },
  { id:'ghost',title:'Разведчик «Призрак»',category:'Оперативники',rarity:'Эпический',price:160,currency:'gold',level:4,description:'Лёгкая экипировка и маскировочная накидка.' },
  { id:'falcon',title:'Снайпер «Сокол»',category:'Оперативники',rarity:'Эпический',price:180,currency:'gold',level:5,description:'Разгрузка дальнего наблюдения и камуфляж.' },
  { id:'bastion',title:'Сапёр «Бастион»',category:'Оперативники',rarity:'Легендарный',price:220,currency:'gold',level:6,description:'Тяжёлая защита и инженерное снаряжение.' },
  { id:'assault-kit',title:'Набор штурмовика',category:'Наборы',rarity:'Редкий',price:850,currency:'credits',level:1,description:'AR-17, базовый камуфляж и стартовые кредиты.' },
  { id:'elite-kit',title:'Элитный комплект',category:'Наборы',rarity:'Эпический',price:220,currency:'gold',level:5,description:'Редкая экипировка, камуфляж и золотой бонус.' }
];
interface Wallet { credits: number; gold: number; }
const WALLET_KEY='black_tide_wallet', OWNED_KEY='black_tide_owned', SELECTED_KEY='black_tide_selected';
export class StoreSystem {
  private readonly auth = new LocalGuestAuthProvider();
  private readonly billing: IBillingProvider = new SandboxBillingProvider();
  private wallet: Wallet = this.loadWallet();
  private owned = new Set<string>(['ar17','forest']);
  private selected = { weapon:'ar17', skin:'forest', operator:'vector' };
  private tab: StoreTab='weapons';
  private weaponFilter='Все';
  private profile: AuthProfile | null=null;
  constructor(private readonly root: HTMLElement, private readonly onWeaponSelect: (weapon: string, skin: string, operator: string) => void) {
    try { this.owned = new Set<string>(JSON.parse(localStorage.getItem(OWNED_KEY) ?? '["ar17","forest"]') as string[]); } catch { this.owned=new Set(['ar17','forest']); }
    try { this.selected = { ...this.selected, ...(JSON.parse(localStorage.getItem(SELECTED_KEY) ?? '{}') as Partial<typeof this.selected>) }; } catch {}
    this.bind(); void this.initialize();
  }
  private loadWallet(): Wallet {
    try { const data=JSON.parse(localStorage.getItem(WALLET_KEY) ?? '{}') as Partial<Wallet>; return { credits:Math.max(0,Number(data.credits??1200)),gold:Math.max(0,Number(data.gold??50)) }; } catch { return {credits:1200,gold:50}; }
  }
  private persist(): void {
    localStorage.setItem(WALLET_KEY,JSON.stringify(this.wallet));
    localStorage.setItem(OWNED_KEY,JSON.stringify([...this.owned]));
    localStorage.setItem(SELECTED_KEY,JSON.stringify(this.selected));
    void this.auth.syncProgress({wallet:this.wallet,owned:[...this.owned],selected:this.selected});
    this.renderWallet();
  }
  private async initialize(): Promise<void> {
    this.profile=await this.auth.signInGuest();
    const hasLocalProgress=Boolean(localStorage.getItem('black_tide_progress'));
    const cloud=await this.auth.loadProgress();
    if(cloud&&!hasLocalProgress){
      const remote=cloud.progress;
      const wallet=remote.wallet as Partial<Wallet>|undefined;
      if(wallet)this.wallet={credits:Math.max(0,Number(wallet.credits??this.wallet.credits)),gold:Math.max(0,Number(wallet.gold??this.wallet.gold))};
      if(Array.isArray(remote.owned))this.owned=new Set(remote.owned.filter((id):id is string=>typeof id==='string'));
      const selected=remote.selected as Partial<typeof this.selected>|undefined;
      if(selected)this.selected={...this.selected,...selected};
      localStorage.setItem('black_tide_progress',JSON.stringify(remote));
      localStorage.setItem('black_tide_wallet',JSON.stringify(this.wallet));
      localStorage.setItem('black_tide_owned',JSON.stringify([...this.owned]));
      localStorage.setItem('black_tide_selected',JSON.stringify(this.selected));
    }
    this.renderWallet();
    this.onWeaponSelect(this.selected.weapon, this.selected.skin, this.selected.operator);
    const name=this.root.querySelector<HTMLElement>('#profile-nickname'); if(name)name.textContent=this.profile.nickname;
    const id=this.root.querySelector<HTMLElement>('#profile-id'); if(id)id.textContent=this.profile.playerId;
  }
  private bind(): void {
    this.root.querySelector<HTMLButtonElement>('#store-open')?.addEventListener('click',()=>this.open('weapons'));
    this.root.querySelector<HTMLButtonElement>('#store-close')?.addEventListener('click',()=>this.close());
    this.root.querySelector<HTMLButtonElement>('#daily-reward')?.addEventListener('click',()=>this.claimDailyReward());
    for(const button of this.root.querySelectorAll<HTMLButtonElement>('[data-store-tab]'))button.addEventListener('click',()=>this.open(button.dataset.storeTab as StoreTab));
    this.root.querySelector<HTMLButtonElement>('#profile-edit')?.addEventListener('click',()=>this.editProfile());
    this.root.querySelector<HTMLButtonElement>('#restore-purchases')?.addEventListener('click',()=>{void this.restore();});
    this.root.querySelectorAll<HTMLButtonElement>('[data-store-topup]').forEach(button=>button.addEventListener('click',()=>this.open('bank')));
    this.renderWallet();
  }
  private editProfile(): void {
    const nickname=window.prompt('Ник бойца (до 20 символов):',this.profile?.nickname??'Боец');
    if(nickname===null)return;
    void this.auth.signInGuest(nickname).then(profile=>{this.profile=profile;const name=this.root.querySelector<HTMLElement>('#profile-nickname');if(name)name.textContent=profile.nickname;const id=this.root.querySelector<HTMLElement>('#profile-id');if(id)id.textContent=profile.playerId;});
  }
  private renderWallet(): void {
    for(const [id,value] of [['credits',this.wallet.credits],['gold',this.wallet.gold]] as const){const el=this.root.querySelector<HTMLElement>(`#wallet-${id}`);if(el)el.textContent=value.toLocaleString('ru-RU');}
  }
  openTab(tab: StoreTab): void { this.open(tab); }
  private open(tab: StoreTab): void {
    this.tab=tab;this.root.querySelector('#store-panel')?.classList.add('visible');
    this.root.querySelector('#menu')?.classList.add('arsenal-open');
    for(const button of this.root.querySelectorAll<HTMLButtonElement>('[data-store-tab]'))button.classList.toggle('active',button.dataset.storeTab===tab);
    this.render();
  }
  private close(): void {this.root.querySelector('#store-panel')?.classList.remove('visible');this.root.querySelector('#menu')?.classList.remove('arsenal-open');}
  private render(): void {
    const host=this.root.querySelector<HTMLElement>('#store-items');if(!host)return;host.replaceChildren();
    const title=this.root.querySelector<HTMLElement>('#store-title');if(title)title.textContent=({weapons:'ОРУЖИЕ',skins:'КАМУФЛЯЖИ И СКИНЫ',operators:'ОПЕРАТИВНИКИ',bank:'БАНК И НАБОРЫ'})[this.tab];
    if(this.tab==='bank'){void this.renderBank(host);return;}
    const entries=ITEMS.filter(item=>this.tab==='weapons'?['Штурмовые','Снайперские','Пистолеты','Ножи'].includes(item.category):this.tab==='skins'?['Базовые','Тактические','Мастерские'].includes(item.category):item.category==='Оперативники');
    if(this.tab==='weapons'){
      const filters=document.createElement('div');filters.className='store-category-filters';
      for(const category of ['Все','Штурмовые','Снайперские','Пистолеты','Ближний бой']){const button=document.createElement('button');button.textContent=category;button.className=this.weaponFilter===category?'active':'';button.addEventListener('click',()=>{this.weaponFilter=category;this.render();});filters.append(button);}host.append(filters);
      const caseCard=document.createElement('article');caseCard.className='store-item tactical-case';const caseTitle=document.createElement('b');caseTitle.textContent='ТАКТИЧЕСКИЙ КЕЙС';const caseDesc=document.createElement('p');caseDesc.textContent='Случайный камуфляж или бонус валюты. Содержимое определяется при открытии.';const casePrice=document.createElement('small');casePrice.textContent='500 кредитов';const caseButton=document.createElement('button');caseButton.className='store-action';caseButton.textContent='ОТКРЫТЬ КЕЙС';caseButton.addEventListener('click',()=>this.openTacticalCase(caseCard));caseCard.append(caseTitle,caseDesc,casePrice,caseButton);host.append(caseCard);
    }
    const visibleEntries=entries.filter(item=>this.tab!=='weapons'||this.weaponFilter==='Все'||(this.weaponFilter==='Ближний бой'?item.category==='Ножи':item.category===this.weaponFilter));
    for(const item of visibleEntries){const card=document.createElement('article');card.className='store-item';const heading=document.createElement('b');heading.textContent=item.title;const meta=document.createElement('small');meta.textContent=`${item.rarity} · ${item.category} · Ур. ${item.level}`;const desc=document.createElement('p');desc.textContent=item.description;const price=document.createElement('span');price.textContent=item.price===0?'БЕСПЛАТНО':`${item.price} ${item.currency==='gold'?'зол.':'кр.'}`;
      const skinId=['forest','desert','urban','tiger','geometry','carbon','gold','platinum','crystal','neon'].includes(item.id)?item.id:null;
      if(skinId){const preview=createCamoPreviewCanvas(skinId);preview.className='camo-preview';preview.setAttribute('aria-label',`Предпросмотр узора ${item.title}`);card.append(preview);}
      if(item.weapon){const stats=({ar17:[72,76,82,74],sr50:[96,28,95,42],px9:[48,84,76,94],m9:[68,40,90,100]} as Record<string,number[]>)[item.id]??[50,50,50,50];const labels=['УРОН','ТЕМП','ТОЧНОСТЬ','МОБИЛЬНОСТЬ'];const bars=document.createElement('div');bars.className='weapon-stat-bars';stats.forEach((value,index)=>{const line=document.createElement('div');const label=document.createElement('small');label.textContent=labels[index];const track=document.createElement('span');const fill=document.createElement('i');fill.style.width=`${value}%`;track.append(fill);line.append(label,track);bars.append(line);});card.append(bars);}
      const action=document.createElement('button');action.className='store-action';const isOwned=this.owned.has(item.id);action.textContent=isOwned?(this.isSelected(item.id)?'ВЫБРАНО':'ВЫБРАТЬ'):'КУПИТЬ';action.disabled=item.level>this.level();action.addEventListener('click',()=>this.buyOrSelect(item));card.append(heading,meta,desc,price,action);host.append(card);}
  }
  private level(): number {return Math.max(1,Math.floor(Math.sqrt(Math.max(0,Number(localStorage.getItem('black_tide_xp')??0))/500))+1);}
  private isSelected(id:string):boolean{const item=ITEMS.find(entry=>entry.id===id);return this.selected.weapon===(item?.weapon??id)||this.selected.skin===id||this.selected.operator===id;}
  private buyOrSelect(item:StoreItem):void {
    if(item.level>this.level())return;
    if(!this.owned.has(item.id)){
      const balance=this.wallet[item.currency];if(balance<item.price){if(item.currency==='gold')this.open('bank');else window.alert('Недостаточно кредитов. Зарабатывайте их в матчах.');return;}
      this.wallet[item.currency]-=item.price;this.owned.add(item.id);
      if(item.id==='assault-kit'){this.wallet.credits+=600;this.owned.add('ar17');this.owned.add('forest');}
      if(item.id==='elite-kit'){this.wallet.gold+=80;this.owned.add('gold');}
    }
    if(item.weapon)this.selected.weapon=item.weapon;
    else if(['forest','desert','urban','tiger','geometry','carbon','gold','platinum','crystal','neon'].includes(item.id))this.selected.skin=item.id;
    else this.selected.operator=item.id;
    this.persist();this.onWeaponSelect(this.selected.weapon,this.selected.skin,this.selected.operator);this.render();
  }
  private async renderBank(host:HTMLElement):Promise<void>{
    const products=await this.billing.getProducts();
    const notice=document.createElement('p');notice.className='store-notice';notice.textContent='Тестовый режим оплаты · Платёжный шлюз будет подключён позже. Реального списания денег нет.';host.append(notice);
    for(const pack of products){const card=document.createElement('article');card.className='store-item';const title=document.createElement('b');title.textContent=pack.title;const desc=document.createElement('p');desc.textContent=`+${pack.gold} золотых слитков`;const price=document.createElement('small');price.textContent=pack.displayPrice;const action=document.createElement('button');action.className='store-action';action.textContent='ПОПОЛНИТЬ';action.addEventListener('click',()=>{void this.purchase(pack);});card.append(title,desc,price,action);host.append(card);}
    for(const id of ['assault-kit','elite-kit']){const item=ITEMS.find(entry=>entry.id===id);if(!item)continue;const card=document.createElement('article');card.className='store-item';const title=document.createElement('b');title.textContent=item.title;const desc=document.createElement('p');desc.textContent=item.description;const price=document.createElement('small');price.textContent=`${item.price} ${item.currency==='gold'?'зол.':'кр.'}`;const action=document.createElement('button');action.className='store-action';action.textContent='КУПИТЬ';action.addEventListener('click',()=>this.buyOrSelect(item));card.append(title,desc,price,action);host.append(card);}
    const restore=document.createElement('button');restore.className='store-action';restore.textContent='ВОССТАНОВИТЬ ТЕСТОВЫЕ ПОКУПКИ';restore.addEventListener('click',()=>{void this.restore();});host.append(restore);
  }
  private async purchase(pack:BillingProduct):Promise<void>{
    try{const receipt=await this.billing.purchasePack(pack.id);if(receipt.verified)throw new Error('Тестовый чек не должен считаться подтверждённым платёжным сервером.');this.wallet.gold+=pack.gold;this.persist();this.render();window.alert(`Тестовое начисление выполнено: +${pack.gold} золотых слитков. Чек ${receipt.transactionId} не подтверждён реальным платёжным шлюзом.`);}catch(error){if(error instanceof Error&&error.message!=='Покупка отменена.')window.alert(error.message);}
  }
  private async restore():Promise<void>{const receipts=await this.billing.restorePurchases();window.alert(`Найдено тестовых транзакций: ${receipts.length}. Реальные покупки не восстанавливаются без платёжного провайдера.`);}
  private claimDailyReward():void{const key='black_tide_daily_reward';const today=new Date().toISOString().slice(0,10);if(localStorage.getItem(key)===today){window.alert('Ежедневная награда уже получена.');return;}localStorage.setItem(key,today);this.awardCredits(250);window.alert('Ежедневное задание выполнено: +250 кредитов.');}
  awardCredits(amount:number):void{this.wallet.credits+=Math.max(0,Math.floor(amount));this.persist();}
  awardGold(amount:number):void{this.wallet.gold+=Math.max(0,Math.floor(amount));this.persist();}
  syncPlayerProgress(level:number,xp:number):void{if(this.profile){this.profile.level=level;this.profile.xp=xp;localStorage.setItem('black_tide_profile',JSON.stringify(this.profile));}this.persist();}
  private openTacticalCase(card:HTMLElement):void{if(this.wallet.credits<500){window.alert('Недостаточно кредитов для кейса.');return;}const button=card.querySelector<HTMLButtonElement>('button');if(button)button.disabled=true;card.classList.add('opening');window.setTimeout(()=>{this.wallet.credits-=500;const drops=['forest','desert','urban','tiger','geometry','carbon','gold','platinum','crystal','neon'];const roll=Math.random();const candidate=drops[Math.floor(Math.random()*drops.length)];let message='';if(!this.owned.has(candidate)){this.owned.add(candidate);this.selected.skin=candidate;message=`Выпал камуфляж: ${candidate.toUpperCase()}!`;}else if(roll<.82){this.wallet.credits+=350;message='Дубликат обменян на 350 кредитов.';}else{this.wallet.gold+=12;message='Бонус кейса: +12 золотых слитков.';}this.persist();this.onWeaponSelect(this.selected.weapon,this.selected.skin,this.selected.operator);window.alert(message);card.classList.remove('opening');if(button)button.disabled=false;this.render();},900);}
}
