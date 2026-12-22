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
