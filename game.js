const N = 9;
const COLORS = ['#f75b8e','#35c8de','#8d68ed','#ffc444','#61cb91','#ff8b57'];
const SHAPES = [
  [[0,0]], [[0,0],[1,0]], [[0,0],[0,1]], [[0,0],[1,0],[2,0]], [[0,0],[0,1],[0,2]],
  [[0,0],[1,0],[0,1]], [[0,0],[1,0],[1,1]], [[0,0],[0,1],[1,1]], [[1,0],[0,1],[1,1]],
  [[0,0],[1,0],[0,1],[1,1]], [[0,0],[1,0],[2,0],[1,1]], [[0,0],[0,1],[0,2],[1,2]],
  [[0,0],[1,0],[2,0],[3,0]], [[0,0],[0,1],[0,2],[0,3]], [[0,0],[1,0],[1,1],[2,1]],
  [[0,0],[1,0],[2,0],[0,1],[1,1]], [[0,0],[1,0],[0,1],[1,1],[0,2]],
];
let board, choices, score, dragging, preview = [];
const el = id => document.getElementById(id);

function randomPiece(){ const cells=SHAPES[Math.floor(Math.random()*SHAPES.length)]; return {cells, color:COLORS[Math.floor(Math.random()*COLORS.length)], id:crypto.randomUUID()}; }
function reset(){ board=Array.from({length:N},()=>Array(N).fill(null)); choices=[randomPiece(),randomPiece(),randomPiece()]; score=0; el('game-over').classList.add('hidden'); draw(); say('Place your blocks to bloom!'); }
function draw(){
  el('score').textContent=score; el('best-score').textContent=localStorage.blockBloomBest||0;
  el('board').innerHTML=''; board.flatMap((row,r)=>row.map((color,c)=>({color,r,c}))).forEach(({color,r,c})=>{const cell=document.createElement('div');cell.className='cell'+(color?' filled':'');cell.dataset.r=r;cell.dataset.c=c;if(color)cell.style.background=color;el('board').append(cell)});
  const tray=el('tray');tray.innerHTML='';choices.forEach(piece=>tray.append(pieceElement(piece)));
}
function pieceElement(piece){
  const item=document.createElement('div'); item.className='piece'; item.dataset.id=piece.id; item.setAttribute('aria-label','Block piece');
  const maxX=Math.max(...piece.cells.map(x=>x[0])), maxY=Math.max(...piece.cells.map(x=>x[1])); const shape=document.createElement('div');shape.className='shape';shape.style.gridTemplateColumns=`repeat(${maxX+1},19px)`;shape.style.gridTemplateRows=`repeat(${maxY+1},19px)`;
  piece.cells.forEach(([x,y])=>{const b=document.createElement('i');b.className='mini';b.style.background=piece.color;b.style.gridColumn=x+1;b.style.gridRow=y+1;shape.append(b)});item.append(shape);
  item.addEventListener('pointerdown',startDrag); return item;
}
function startDrag(e){ const piece=choices.find(p=>p.id===e.currentTarget.dataset.id); if(!piece)return; e.preventDefault();dragging={piece,source:e.currentTarget,pointerId:e.pointerId}; dragging.source.setPointerCapture?.(e.pointerId); dragging.source.classList.add('dragging'); moveDrag(e);window.addEventListener('pointermove',moveDrag);window.addEventListener('pointerup',endDrag,{once:true}); }
function boardCellAt(x,y){const grid=el('board'),rect=grid.getBoundingClientRect();if(x<rect.left||x>rect.right||y<rect.top||y>rect.bottom)return null;const cellSize=grid.children[0].getBoundingClientRect().width,gap=(rect.width-cellSize*N)/(N-1),step=cellSize+gap;const c=Math.floor((x-rect.left)/step),r=Math.floor((y-rect.top)/step);return r>=0&&r<N&&c>=0&&c<N?{r,c}:null;}
function moveDrag(e){if(!dragging)return; const source=dragging.source;source.style.left=e.clientX+'px';source.style.top=e.clientY+'px';const cell=boardCellAt(e.clientX,e.clientY); clearPreview();if(cell){const {r,c}=cell; const pos=anchorPosition(dragging.piece,r,c);if(pos){preview=pos; const valid=canPlace(dragging.piece,pos);pos.forEach(([rr,cc])=>el('board').children[rr*N+cc].classList.add(valid?'preview':'invalid'));}} }
function anchorPosition(piece,r,c){const maxX=Math.max(...piece.cells.map(x=>x[0])),maxY=Math.max(...piece.cells.map(x=>x[1]));let startR=r-Math.floor(maxY/2),startC=c-Math.floor(maxX/2);const positions=piece.cells.map(([x,y])=>[startR+y,startC+x]);return positions.every(([rr,cc])=>rr>=0&&rr<N&&cc>=0&&cc<N)?positions:null;}
function clearPreview(){preview.forEach(([r,c])=>el('board').children[r*N+c]?.classList.remove('preview','invalid'));preview=[];}
function canPlace(piece,pos){return pos.every(([r,c])=>!board[r][c]);}
function endDrag(e){window.removeEventListener('pointermove',moveDrag);if(!dragging)return; const cell=boardCellAt(e.clientX,e.clientY);let placed=false;if(cell){const pos=anchorPosition(dragging.piece,cell.r,cell.c);if(pos&&canPlace(dragging.piece,pos)){place(dragging.piece,pos);placed=true}}clearPreview();if(!placed)dragging.source.removeAttribute('style');dragging.source.classList.remove('dragging');dragging=null;}
function place(piece,pos){pos.forEach(([r,c])=>board[r][c]=piece.color); choices=choices.filter(p=>p.id!==piece.id);score+=pos.length;const cleared=getCleared();if(!choices.length)choices=[randomPiece(),randomPiece(),randomPiece()];draw();if(score>+(localStorage.blockBloomBest||0))localStorage.blockBloomBest=score;el('score').textContent=score;el('best-score').textContent=localStorage.blockBloomBest;if(cleared.size){resolveLines([...cleared].map(key=>key.split(',').map(Number)));}else{say(`+${pos.length} points`);setTimeout(checkGame,120);}}
function resolveLines(cells){const bloomed=cells.map(([r,c])=>({r,c,color:board[r][c]}));score+=cells.length*10;el('score').textContent=score;if(score>+(localStorage.blockBloomBest||0))localStorage.blockBloomBest=score;el('best-score').textContent=localStorage.blockBloomBest;say(cells.length>9?`SUPER BLOOM! +${cells.length*10}`:`BLOOM! +${cells.length*10}`,true);cells.forEach(([r,c])=>board[r][c]=null);draw();const effects=makeBloomEffects(bloomed);bloomBlocks(effects);explode(effects);setTimeout(checkGame,0);}
function getCleared(){const found=new Set(),add=line=>line.every(([r,c])=>board[r][c])&&line.forEach(([r,c])=>found.add(`${r},${c}`));for(let i=0;i<N;i++){add(Array.from({length:N},(_,j)=>[i,j]));add(Array.from({length:N},(_,j)=>[j,i]));}add(Array.from({length:N},(_,i)=>[i,i]));add(Array.from({length:N},(_,i)=>[i,N-1-i]));return found;}
function makeBloomEffects(blocks){const wrap=el('board-wrap').getBoundingClientRect();return blocks.map(({r,c,color},i)=>{const rect=el('board').children[r*N+c].getBoundingClientRect();return {color,i,left:rect.left-wrap.left,top:rect.top-wrap.top,width:rect.width,height:rect.height};});}
function bloomBlocks(effects){effects.forEach(({color,i,left,top,width,height})=>{const block=document.createElement('i'),spread=(i-(effects.length-1)/2)*20;block.className='bloom-block';block.style.background=color;block.style.left=left+'px';block.style.top=top+'px';block.style.width=width+'px';block.style.height=height+'px';block.style.setProperty('--bloom-x',spread+'px');block.style.setProperty('--bloom-y',(-130-Math.abs(spread)*.35)+'px');block.style.setProperty('--bloom-rotate',(spread*.65)+'deg');el('burst-layer').append(block);setTimeout(()=>block.remove(),650);});}
function explode(effects){effects.forEach(({color,left,top,width,height})=>{for(let i=0;i<5;i++){const p=document.createElement('i');p.className='particle';p.style.background=color;p.style.left=(left+width/2)+'px';p.style.top=(top+height/2)+'px';p.style.setProperty('--x',(Math.random()*80-40)+'px');p.style.setProperty('--y',(Math.random()*80-40)+'px');el('burst-layer').append(p);setTimeout(()=>p.remove(),600)}})}
function checkGame(){if(choices.every(piece=>!hasFit(piece))){el('final-score').textContent=score;el('game-over').classList.remove('hidden')}}
function hasFit(piece){for(let r=0;r<N;r++)for(let c=0;c<N;c++){const p=anchorPosition(piece,r,c);if(p&&canPlace(piece,p))return true}return false}
function say(text,combo=false){const m=el('message');m.textContent=text;m.classList.toggle('combo',combo);setTimeout(()=>m.classList.remove('combo'),400)}
el('new-game').onclick=reset;el('play-again').onclick=reset;reset();
