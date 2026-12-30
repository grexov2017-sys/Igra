export interface MapDefinition{id:string;name:string;region:string;source:'procedural'|'osm';sizeMeters:[number,number];}
export const MAP_CATALOG:readonly MapDefinition[]=[
{id:'harbor',name:'Порт',region:'Промышленная гавань',source:'procedural',sizeMeters:[620,480]},
{id:'shlyuz',name:'Микрорайон Шлюз',region:'Новосибирск, Советский район',source:'osm',sizeMeters:[900,900]},
{id:'old-town',name:'Старый город',region:'Городская застройка',source:'procedural',sizeMeters:[700,700]},
{id:'industrial',name:'Индустриальная зона',region:'Заводской район',source:'procedural',sizeMeters:[800,600]},
{id:'desert',name:'Пустынный форпост',region:'Пустынная местность',source:'procedural',sizeMeters:[800,800]},
{id:'snow-base',name:'Снежная база',region:'Северный сектор',source:'procedural',sizeMeters:[700,700]},
{id:'suburb',name:'Пригород',region:'Жилой сектор',source:'procedural',sizeMeters:[900,700]},
{id:'rail-yard',name:'Железнодорожный узел',region:'Транспортный узел',source:'procedural',sizeMeters:[900,600]},
{id:'dam',name:'Гидроузел',region:'Канал и техническая зона',source:'procedural',sizeMeters:[850,650]}
] as const;
