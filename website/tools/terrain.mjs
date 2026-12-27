// An original contour drawing. Sample a synthetic elevation field with marching squares.
import { writeFileSync } from 'node:fs';
const { sin, cos, exp } = Math;
function height(x, y) {
  const u = x + sin(y/34 + x/60)*12 + sin(y/12 + x/34)*2;
  const v = y + sin(x/33-y/60)*8 + sin(x/14-y/22)*2;
  const hill = (cx,cy,a,b,k) => exp(-(((u-cx+(v-cy)*k)/a)**2+((v-cy)/b)**2));
  return 91*hill(503,124,153,149,.4) + 52*hill(190,193,118,147,.42)
       + 73*hill(370,372,136,127,.51) + 48*hill(32,428,130,95,.65)
       - 28*hill(246,282,102,54,.36) + 24*hill(609,479,100,175,.42)
       + 13*cos((x+y)/88) + 10*sin(y/81) + 4*sin(x/28 + y/38);
}
const width=660, h=530, step=4;
const grid=Array.from({ length: h/step+2 },(_,j)=>Array.from({ length:width/step+2 },(_,i)=>height(i*step,j*step)));
let contours='';
for (let z=-16;z<=111;z+=3.8) {
  const segments = new Map(), points=new Map();
  function add(p,q) {
    if(!segments.has(p)) segments.set(p,[]);
    segments.get(p).push(q);
  }
  for(let j=0;j<h/step;j++)for(let i=0;i<width/step;i++){
    const hits=[];
    function cut(x,y,a,b){
      const f=grid[y][x],g=grid[y+b][x+a];
      if ((f<z)===(g<z)) return;
      const t=(z-f)/(g-f), key=x+':'+y+':'+a;
      points.set(key,[(x+t*a)*step,(y+t*b)*step]);
      hits.push(key);
    }
    cut(i,j,1,0);cut(i+1,j,0,1);cut(i,j+1,1,0);cut(i,j,0,1);
    while(hits.length){const p=hits.pop(), q=hits.pop(); add(p,q);add(q,p);}
  }
  function line(k) {
    const path=[];
    while(k&&segments.has(k)){
      path.push(points.get(k));
      const next=segments.get(k).find(v=>segments.has(v));
      segments.delete(k);
      k=next;
    }
    if(path.length<4)return;
    const reduced=path.filter((_,i)=>!(i%3)||i===path.length-1);
    if(Math.hypot(path[0][0]-path.at(-1)[0],path[0][1]-path.at(-1)[1])<7)reduced.push(path[0]);
    const fmt=p=>p.map(v=>+v.toFixed(1)).join(' ');
    let d='M'+fmt(reduced[0]);
    for(let i=1;i<reduced.length-1;i++){
      const a=reduced[i],b=reduced[i+1];
      d+='Q'+fmt(a)+' '+fmt([(a[0]+b[0])/2,(a[1]+b[1])/2]);
    }
    contours+='<path d="'+d+'L'+fmt(reduced.at(-1))+'"/>\n';
  }
  for(const [k,v] of segments)if(v.length===1)line(k);
  for(const k of segments.keys())line(k);
}
const path='M104 389 C94 350 125 319 187 319 S274 342 302 303 Q315 283 330 255 C354 206 392 247 429 217 C468 185 405 159 447 138 Q466 128 513 122';
const nodes=[[104,389],[330,255],[513,122]].map(([x,y])=>
  '<g transform="translate('+x+' '+y+')"><circle r="23" fill="#fe5522" fill-opacity=".14"/><circle r="12" stroke="#fffaf4" fill="#ef4b1b" stroke-width="4"/><circle r="4" fill="white"/></g>').join('');
const trees=[[179,230],[196,235],[184,247],[212,222],[418,378],[435,385],[453,381],[432,366],[550,252],[565,265],[572,249],[246,392],[258,405],[313,109],[325,98],[339,105]];
const forest=trees.map(([x,y])=>'<path transform="translate('+x+' '+y+')" d="M0 -7L-4 0H-2L-6 6H6L2 0H4Z M0 6V10" fill="#507266" stroke="#507266" stroke-linejoin="round" stroke-width="1.3"/>').join('');
writeFileSync('www/terrain.svg', '<svg xmlns="http://www.w3.org/2000/svg" width="660" height="530" viewBox="0 0 660 530">'+
'<defs><pattern id="grid" width="80" height="80" patternUnits="userSpaceOnUse"><path d="M0 40H80 M40 0V80" stroke="#807767" opacity=".10"/><path d="M35 40H45 M40 35V45" stroke="#706253" opacity=".44"/></pattern>'+
'<radialGradient id="soft"><stop offset=".54" stop-color="white"/><stop offset="1" stop-color="white" stop-opacity="0"/></radialGradient>'+
'<mask id="fade"><ellipse cx="337" cy="260" rx="354" ry="278" fill="url(#soft)"/></mask>'+
'<radialGradient id="sun"><stop stop-color="#ff9957" stop-opacity=".38"/><stop offset="1" stop-color="#ffc89e" stop-opacity="0"/></radialGradient>'+
'<path id="route" d="'+path+'"/></defs>'+
'<g mask="url(#fade)"><rect width="660" height="530" fill="url(#grid)"/><circle cx="502" cy="123" r="189" fill="url(#sun)"/><circle cx="153" cy="394" r="141" fill="url(#sun)"/><g stroke="#c5855a" stroke-opacity=".54" stroke-width="1" fill="none">'+contours+'</g></g>'+
forest+'<g stroke-linecap="round" fill="none"><use href="#route" stroke="#fffcf4" stroke-width="10"/><use href="#route" stroke="#ec4b18" stroke-width="4.5"/>'+
'<path d="M513 122V60" stroke="#212e29" stroke-width="3"/><path d="M514 61L561 74L514 89Z" fill="#f64d19"/></g>'+nodes+
'<g transform="translate(567 393)" fill="#35443f"><circle r="23" fill="none" stroke="#696559" stroke-width=".8"/><path d="M0-18L6 10L0 5L-6 10Z"/><path d="M0 5L6 10L0-18Z" fill="#a2aaa1"/><text y="-30" font-size="12" font-family="monospace" text-anchor="middle">N</text></g></svg>');
