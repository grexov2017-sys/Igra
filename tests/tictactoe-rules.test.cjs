const test=require("node:test");
const assert=require("node:assert/strict");
const fs=require("node:fs");
const vm=require("node:vm");
const src=fs.readFileSync(require("node:path").join(__dirname,"../games/tictactoe.js"),"utf8");
const sandbox={window:{},G:{},E:function(){},Play:{},mount:function(){},toast:function(){}};
vm.runInNewContext(src,sandbox);
const R=sandbox.window.UMTicTacToeRules;
test("tic-tac-toe detects all winning lines and draws",()=>{
 assert.equal(R.winner(["X","X","X","O","O",null,null,null,null]),"X");
 assert.equal(R.winner(["X","O",null,"X","O",null,"X",null,null]),"X");
 assert.equal(R.winner(["X","O","X","X","O","O","O","X","X"]),"draw");
 assert.equal(R.winner(Array(9).fill(null)),null);
});
test("AI takes an immediate win and blocks an immediate loss",()=>{
 assert.equal(R.bestMove(["O","O",null,"X","X",null,null,null,null],"O"),2);
 assert.equal(R.bestMove(["X","X",null,"O",null,null,null,null,null],"O"),2);
});
test("AI never chooses an occupied cell",()=>{
 const b=["X",null,null,null,"O",null,null,null,"X"];
 assert.ok(R.bestMove(b,"O")!==0&&R.bestMove(b,"O")!==4&&R.bestMove(b,"O")!==8);
});

test("local two-player mode accepts alternating X and O moves and labels the toggle",()=>{
 class Node{
  constructor(tag,cls,text){this.tag=tag;this.className=cls||"";this.textContent=text||"";this.children=[];this.attrs={};this.style={};this.disabled=false;this.onclick=null;this._html="";}
  appendChild(n){this.children.push(n);n.parentNode=this;return n;}
  setAttribute(k,v){this.attrs[k]=String(v);}
  set innerHTML(v){this._html=v;if(v==="")this.children=[];}
  get innerHTML(){return this._html;}
 }
 let mounted;
 const ui={window:{},G:{},E:(tag,cls,text)=>new Node(tag,cls,text),Play:{win(){},restart(){}},mount:n=>mounted=n,toast(){}};
 vm.runInNewContext(src,ui);
 const state=ui.G.tictactoe.gen();
 ui.G.tictactoe.draw(state);
 const actions=mounted.children[3],mode=actions.children[1],grid=mounted.children[2];
 mode.onclick();
 assert.equal(state.mode,"local");
 assert.equal(mode.textContent,"🤖 Играть против ИИ");
 assert.equal(mode.attrs["aria-pressed"],"true");
 grid.children[0].onclick();
 assert.equal(state.board[0],"X");
 assert.equal(state.turn,"O");
 grid.children[1].onclick();
 assert.equal(state.board[1],"O","second local player can make a move");
 assert.equal(state.turn,"X");
 mode.onclick();
 assert.equal(state.mode,"ai");
 assert.equal(mode.textContent,"👥 Играть вдвоём");
 assert.equal(mode.attrs["aria-pressed"],"false");
});
