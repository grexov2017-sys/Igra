const fs=require("fs");
const path=require("path");
const html=fs.readFileSync(path.join(__dirname,"..","Hello World.html"),"utf8");
const inventory=fs.readFileSync(path.join(__dirname,"..","docs","GAME_STORY_BIBLE.md"),"utf8");
const start=html.indexOf("var StoryCampaign=(function(){");
const end=html.indexOf("var Play={",start);
if(start<0||end<0)throw new Error("StoryCampaign module must be defined before Play");
const story=html.slice(start,end);
const keys=["lights","rebus","anagram","riddles","quiz","pattern","matches","wordsearch","wordle","sudoku","cryptogram","g2048","tetris","sea","mines","p15","memory","hanoi","bulls","nono","snake","sokoban","schulte","stroop","maze","cross","chain","react","chess","checkers","block","gems"];
for(const key of keys){
  const row=new RegExp("\\n"+key+":\\{title:").test(story);
  if(!row)throw new Error("Missing unique cinematic intro for "+key);
}
for(const field of ["title","hero","scene","mission","reveal"]){
  if(!story.includes(field+":"))throw new Error("Missing story field "+field);
}
if(!story.includes('K="um17.story"'))throw new Error("Story progress must use a namespaced local key");
if(!story.includes('ov.id="umStoryIntro"')||!story.includes('setAttribute("aria-modal","true")'))throw new Error("Cinematic intro must be an accessible modal");
if(!story.includes('btn.onclick=close')||!story.includes('skip.onclick=close'))throw new Error("Intro needs start and skip actions");
if(!html.includes("StoryCampaign.open(this.type)"))throw new Error("Story intro is not wired into the game start lifecycle");
if(!html.includes("StoryCampaign.won(this.type)"))throw new Error("Story progress is not wired into wins");
if(!html.includes('story:DB.get("um17.story",null)'))throw new Error("UM2 export must include local story progress");
if(!html.includes('"board","gems","exp","story"'))throw new Error("UM2 validation must recognize story payloads");
if(!html.includes('if(isObj(o.story))'))throw new Error("UM2 import must merge story progress");
if(!inventory.includes("### 33. Mafia Poker Club")||!inventory.includes("### 34. Mafia Durak Society"))throw new Error("Story bible must include both separate Mafia projects");
console.log("Offline story campaign: 32 unique catalog cold-opens, local progress, accessible modal, skip/start, and win tracking verified.");
