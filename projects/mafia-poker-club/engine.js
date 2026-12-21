"use strict";
(function(root){
  const SUITS=["♠","♥","♦","♣"],RANKS=[2,3,4,5,6,7,8,9,10,11,12,13,14];
  const names={11:"J",12:"Q",13:"K",14:"A"};
  function rankName(v){return names[v]||String(v);}
  function makeDeck(){const d=[];for(const s of SUITS)for(const r of RANKS)d.push({r,s,id:r+"-"+s});return d;}
  function shuffle(a,rng){const x=a.slice();for(let i=x.length-1;i>0;i--){const j=Math.floor(rng()*(i+1));[x[i],x[j]]=[x[j],x[i]];}return x;}
  function vector5(cards){
    const rs=cards.map(c=>c.r).sort((a,b)=>b-a),counts={};
    rs.forEach(r=>counts[r]=(counts[r]||0)+1);
    const groups=Object.keys(counts).map(Number).map(r=>({r,n:counts[r]})).sort((a,b)=>b.n-a.n||b.r-a.r);
    const flush=cards.every(c=>c.s===cards[0].s);
    const unique=[...new Set(rs)].sort((a,b)=>b-a);
    let straight=0;
    for(let i=0;i<=unique.length-5;i++)if(unique[i]-unique[i+4]===4){straight=unique[i];break;}
    if(!straight&&[14,5,4,3,2].every(r=>unique.includes(r)))straight=5;
    if(flush&&straight)return[8,straight];
    if(groups[0].n===4)return[7,groups[0].r,groups[1].r];
    if(groups[0].n===3&&groups[1].n===2)return[6,groups[0].r,groups[1].r];
    if(flush)return[5,...rs];
    if(straight)return[4,straight];
    if(groups[0].n===3)return[3,groups[0].r,...groups.slice(1).map(g=>g.r).sort((a,b)=>b-a)];
    if(groups[0].n===2&&groups[1].n===2)return[2,Math.max(groups[0].r,groups[1].r),Math.min(groups[0].r,groups[1].r),groups[2].r];
    if(groups[0].n===2)return[1,groups[0].r,...groups.slice(1).map(g=>g.r).sort((a,b)=>b-a)];
    return[0,...rs];
  }
  function compare(a,b){for(let i=0;i<Math.max(a.length,b.length);i++){const x=a[i]||0,y=b[i]||0;if(x!==y)return x>y?1:-1;}return 0;}
  function bestHand(cards){
    if(cards.length<5)throw new Error("At least five cards are required");
    let best=null,bestCards=null;
    for(let a=0;a<cards.length-4;a++)for(let b=a+1;b<cards.length-3;b++)for(let c=b+1;c<cards.length-2;c++)for(let d=c+1;d<cards.length-1;d++)for(let e=d+1;e<cards.length;e++){
      const combo=[cards[a],cards[b],cards[c],cards[d],cards[e]],v=vector5(combo);
      if(!best||compare(v,best)>0){best=v;bestCards=combo;}
    }
    return{rank:best,cards:bestCards,category:["старшая карта","пара","две пары","тройка","стрит","флеш","фулл-хаус","каре","стрит-флеш"][best[0]]};
  }
  function handName(cards){return bestHand(cards).category;}
  function active(s){return s.players.filter(p=>!p.folded);}
  function pot(s){return s.players.reduce((n,p)=>n+p.totalBet,0);}
  function next(s,from,predicate){for(let k=1;k<=s.players.length;k++){const i=(from+k)%s.players.length;if(predicate(s.players[i]))return i;}return -1;}
  function deal(s,n){for(let i=0;i<n;i++)s.board.push(s.deck.pop());}
  function create(seed,stacks){
    let state=seed>>>0||1;
    const random=()=>{state=(Math.imul(state,1664525)+1013904223)>>>0;return state/4294967296;};
    return{random,stacks:(stacks||[1000,1000,1000,1000]).slice(),dealer:-1,handNo:0,players:[],deck:[],board:[],current:0,currentBet:0,minRaise:20,street:"preflop",finished:false,result:null};
  }
  function startHand(s){
    const funded=s.stacks.map((stack,i)=>stack>0?i:-1).filter(i=>i>=0);
    if(funded.length<2)return false;
    const dealerPos=funded.findIndex(i=>i>s.dealer);
    s.dealer=funded[dealerPos<0?0:dealerPos];
    const dealerIndex=funded.indexOf(s.dealer);
    const sb=funded[(dealerIndex+(funded.length===2?0:1))%funded.length],bb=funded[(dealerIndex+(funded.length===2?1:2))%funded.length];
    s.smallBlind=sb;s.bigBlind=bb;
    s.handNo++;s.deck=shuffle(makeDeck(),s.random);s.board=[];
    s.players=s.stacks.map((stack,i)=>({name:["Ты","Дон Вито","Роза","Сальваторе"][i],stack:Math.max(0,stack|0),cards:[s.deck.pop(),s.deck.pop()],bet:0,totalBet:0,folded:stack<=0,allIn:false,acted:false,raiseLocked:false}));
    s.street="preflop";s.currentBet=0;s.minRaise=20;s.finished=false;s.result=null;
    post(s,sb,10);post(s,bb,20);s.currentBet=s.players[bb].bet;
    s.current=next(s,bb,p=>!p.folded&&!p.allIn);
    if(s.current<0)advance(s);
    return true;
  }
  function post(s,i,n){const p=s.players[i],v=Math.min(n,p.stack);p.stack-=v;p.bet+=v;p.totalBet+=v;if(!p.stack)p.allIn=true;}
  function canAct(p){return !p.folded&&!p.allIn;}
  function act(s,i,kind,raiseBy){
    if(s.finished||i!==s.current||!canAct(s))return{ok:false,reason:"not-turn"};
    const p=s.players[i],need=s.currentBet-p.bet;
    if(kind==="fold"){p.folded=true;p.acted=true;}
    else if(kind==="check"){if(need>0)return{ok:false,reason:"call-required"};p.acted=true;}
    else if(kind==="call"){const v=Math.min(need,p.stack);p.stack-=v;p.bet+=v;p.totalBet+=v;p.acted=true;if(!p.stack)p.allIn=true;}
    else if(kind==="raise"){
      if(p.raiseLocked)return{ok:false,reason:"raise-not-reopened"};
      const previousBet=s.currentBet,target=s.currentBet+Math.max(s.minRaise,Math.floor(+raiseBy||40));
      const cost=target-p.bet;if(cost>p.stack||target<=s.currentBet)return{ok:false,reason:"stack-or-minimum"};
      p.stack-=cost;p.bet=target;p.totalBet+=cost;s.minRaise=target-previousBet;s.currentBet=target;
      s.players.forEach((q,j)=>{if(j!==i&&!q.folded&&!q.allIn){q.acted=false;q.raiseLocked=false;}});p.acted=true;
    }else if(kind==="allin"){
      if(!p.stack)return{ok:false,reason:"empty-stack"};
      const target=p.bet+p.stack,previousBet=s.currentBet;
      if(target>previousBet&&p.raiseLocked)return{ok:false,reason:"raise-not-reopened"};
      p.totalBet+=p.stack;p.bet=target;p.stack=0;p.allIn=true;p.acted=true;
      if(target>previousBet){
        const raiseSize=target-previousBet;s.currentBet=target;
        if(raiseSize>=s.minRaise){s.minRaise=raiseSize;s.players.forEach((q,j)=>{if(j!==i&&!q.folded&&!q.allIn){q.acted=false;q.raiseLocked=false;}});}
        else{s.players.forEach((q,j)=>{if(j!==i&&!q.folded&&!q.allIn&&q.acted)q.raiseLocked=true;});}
      }
    }else return{ok:false,reason:"unknown-action"};
    if(active(s).length===1){settleFold(s);return{ok:true,finished:true};}
    const actors=s.players.filter(canAct);
    const roundDone=actors.every(q=>q.acted&&q.bet===s.currentBet);
    if(roundDone){advance(s);return{ok:true,advanced:true};}
    const idx=next(s,i,q=>canAct(q)&&(!q.acted||q.bet<s.currentBet));
    if(idx<0){advance(s);return{ok:true,advanced:true};}
    s.current=idx;return{ok:true};
  }
  function settleFold(s){
    const winner=active(s)[0];const amount=pot(s);winner.stack+=amount;s.stacks=s.players.map(p=>p.stack);s.finished=true;s.result={type:"fold",winners:[s.players.indexOf(winner)],pot:amount};
  }
  function advance(s){
    if(s.finished)return;
    if(s.street==="preflop"){s.street="flop";deal(s,3);}
    else if(s.street==="flop"){s.street="turn";deal(s,1);}
    else if(s.street==="turn"){s.street="river";deal(s,1);}
    else{settleShowdown(s);return;}
    s.players.forEach(p=>{p.bet=0;p.acted=p.folded||p.allIn;p.raiseLocked=false;});
    s.currentBet=0;s.minRaise=20;
    const first=next(s,s.dealer,p=>canAct(p));
    if(first<0){advance(s);return;}
    s.current=first;
    const actors=s.players.filter(canAct);
    if(actors.length<=1&&s.players.filter(p=>!p.folded).length>1){
      actors.forEach(p=>{p.acted=true;p.bet=0;});
      advance(s);
    }
  }
  function settleShowdown(s){
    const live=s.players.map((p,i)=>({p,i})).filter(x=>!x.p.folded);
    const levels=[...new Set(s.players.map(p=>p.totalBet).filter(x=>x>0))].sort((a,b)=>a-b);
    let prev=0;const awards=Array(4).fill(0),pots=[];
    for(const level of levels){
      const contributors=s.players.map((p,i)=>({p,i})).filter(x=>x.p.totalBet>=level);
      const amount=(level-prev)*contributors.length;prev=level;
      let eligible=live.filter(x=>x.p.totalBet>=level);
      // Contributions above every live player's total are dead money; award them to the best live hand.
      if(!eligible.length)eligible=live;
      let winners=eligible;
      if(eligible.length>1){
        let best=null;winners=[];
        for(const x of eligible){const v=bestHand(x.p.cards.concat(s.board)).rank,cmp=best?compare(v,best):1;if(cmp>0){best=v;winners=[x];}else if(cmp===0)winners.push(x);}
      }
      const share=Math.floor(amount/winners.length),rem=amount%winners.length;
      winners.sort((a,b)=>((a.i-(s.dealer+1)+4)%4)-((b.i-(s.dealer+1)+4)%4));
      winners.forEach((x,j)=>awards[x.i]+=share+(j===0?rem:0));
      pots.push({amount,winners:winners.map(x=>x.i)});
    }
    s.players.forEach((p,i)=>p.stack+=awards[i]);s.stacks=s.players.map(p=>p.stack);s.finished=true;
    const winners=awards.map((v,i)=>v>0?i:-1).filter(i=>i>=0);s.result={type:"showdown",winners,awards,pots,pot:pot(s)};
  }
  function aiDecision(s,i){
    const p=s.players[i],need=s.currentBet-p.bet,known=p.cards.concat(s.board);
    let strength=.24;
    if(known.length>=5){
      const cat=bestHand(known).rank[0];strength=[.12,.34,.48,.62,.72,.82,.9,.96,.99][cat];
    }else{
      const a=p.cards[0].r,b=p.cards[1].r,hi=Math.max(a,b),lo=Math.min(a,b),pair=a===b,suited=p.cards[0].s===p.cards[1].s;
      strength=.15+(hi-2)*.025+(lo-2)*.012+(pair?.22:0)+(suited?.06:0)+(hi>=13&&lo>=10?.08:0);
    }
    const price=need/Math.max(1,p.stack+need),roll=s.random();
    if(need>0&&price>.32&&strength<.66)return{kind:"fold"};
    if(!p.raiseLocked&&need===0&&strength>.78&&p.stack>80&&roll<.28)return{kind:"raise",raiseBy:40};
    if(!p.raiseLocked&&need>0&&strength>.88&&p.stack>need+80&&roll<.18)return{kind:"raise",raiseBy:40};
    return need?{kind:"call"}:{kind:"check"};
  }
  function canRaise(s,i,raiseBy=40){const p=s.players[i];if(s.finished||i!==s.current||!p||!canAct(p)||p.raiseLocked)return false;const need=Math.max(0,s.currentBet-p.bet);return p.stack>=need+Math.max(s.minRaise,Math.floor(+raiseBy||40));}
  function applyAI(s){let guard=0;while(!s.finished&&s.current!==0&&guard++<20){const i=s.current,d=aiDecision(s,i);act(s,i,d.kind,d.raiseBy);}return s;}
  const api={SUITS,RANKS,rankName,makeDeck,shuffle,vector5,compare,bestHand,handName,create,startHand,act,advance,settleShowdown,aiDecision,applyAI,pot,canRaise};
  root.MafiaPokerCore=api;
  if(typeof module!=="undefined"&&module.exports)module.exports=api;
})(typeof globalThis!=="undefined"?globalThis:this);