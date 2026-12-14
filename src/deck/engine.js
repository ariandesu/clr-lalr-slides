// @ts-nocheck
const $=s=>document.querySelector(s);
const MAXSTEPS=1000;                        /* same step limit as clr_lalr.c */
const EPSW=['#','eps','epsilon','\u03b5','\u03bb'];
const esc=s=>String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const PRESETS=[
 ['Lab demo','S -> C C\nC -> c C | d','c d d'],
 ['Expressions','E -> E + T | T\nT -> T * F | F\nF -> ( E ) | id','id + id * id'],
 ['CLR not LALR','S -> a A d | b B d | a B e | b A e\nA -> c\nB -> c','a c d'],
 ['Ambiguous','E -> E + E | E * E | id','id + id * id'],
 ['With # (epsilon)','S -> A a | b\nA -> b A | #','b b a'],
 ['No spaces','E->TE\'\nE\'->+TE\'|#\nT->FT\'\nT\'->*FT\'|#\nF->(E)|id','id+id*id'],
 ['L = R','S -> L = R | R\nL -> * R | id\nR -> L','id = * id']
];

/* ================= engine: same steps as clr_lalr.c ================= */
function analyze(src){
  const KEYW=['id','num','if','then','else','while','do','for','int','float','char','true','false','print','return','begin','end','digit','letter'];
  const raw=src.split(/\r?\n/).filter(l=>l.trim());
  if(!raw.length) throw Error('The grammar is empty.');
  const rules=[],lhsNames=[];
  raw.forEach((line,i)=>{                                   /* pass 1: left sides */
    const t=line.trim();
    if(t[0]==='|'){if(!rules.length)throw Error('The first line cannot start with |.');rules.push({l:rules[rules.length-1].l,r:t.slice(1)});return}
    let at=-1,len=0;for(const a of ['->','\u2192','=>','::=']){const p=t.indexOf(a);if(p>=0&&(at<0||p<at)){at=p;len=a.length}}
    const name=at<0?'':t.slice(0,at).trim();
    if(at<0||!name||/\s/.test(name)) throw Error(`Line ${i+1}: write it like A -> x y | z`);
    rules.push({l:name,r:t.slice(at+len)});if(!lhsNames.includes(name))lhsNames.push(name);
  });
  const sym=[],idx=new Map();
  const add=n=>{if(idx.has(n))return idx.get(n);idx.set(n,sym.length);sym.push({n,t:!(/^[A-Z]/.test(n)||lhsNames.includes(n))});return sym.length-1};
  const known=[...lhsNames,...KEYW,...EPSW];
  const symLen=s=>{let b=0;for(const w of known)if(w.length>b&&s.startsWith(w))b=w.length;const m=/^[A-Z]'*/.exec(s);if(m&&m[0].length>b)b=m[0].length;return b||(s.codePointAt(0)>0xffff?2:1)};
  let epsName='eps';
  const addTok=(rhs,tok,many)=>{                            /* split tokens written without spaces */
    if(EPSW.includes(tok)){if(epsName==='eps')epsName=tok;return}
    if(symLen(tok)===tok.length||(many&&(/^[a-z0-9_]+$/.test(tok)||!/[A-Za-z]/.test(tok)))){if(tok==='$')throw Error('Do not write $, it is added automatically.');rhs.push(add(tok));return}
    for(let i=0;i<tok.length;){const n=symLen(tok.slice(i));addTok(rhs,tok.slice(i,i+n),false);i+=n}
  };
  const prods=[null];let start=-1;
  for(const ru of rules){                                   /* pass 2: right sides */
    const L=add(ru.l);if(start<0)start=L;
    for(const alt of ru.r.split('|')){const tk=alt.trim().split(/\s+/).filter(Boolean),rhs=[];for(const x of tk)addTok(rhs,x,tk.length>1);if(!prods.some((q,k)=>k>0&&q.l===L&&q.r.join()===rhs.join()))prods.push({l:L,r:rhs})}
  }
  let an=sym[start].n;do an+="'";while(idx.has(an));
  const S2=add(an);sym[S2].t=false;prods[0]={l:S2,r:[start]};
  const END=add('$');
  const terms=[],nts=[],tIdx=sym.map(()=>-1);
  sym.forEach((s,i)=>{if(s.t){if(i!==END){tIdx[i]=terms.length;terms.push(i)}}else if(i!==S2)nts.push(i)});
  tIdx[END]=terms.length;terms.push(END);
  for(const A of nts) if(!prods.some((p,k)=>k>0&&p.l===A)) throw Error(`${sym[A].n} has no production.`);
  const first=sym.map((s,i)=>new Set(s.t?[tIdx[i]]:[])),nul=sym.map(()=>false);
  for(let ch=true;ch;){ch=false;
    for(const p of prods){let all=true;
      for(const X of p.r){for(const t of first[X])if(!first[p.l].has(t)){first[p.l].add(t);ch=true}if(!nul[X]){all=false;break}}
      if(all&&!nul[p.l]){nul[p.l]=true;ch=true}}}
  const firstSeq=(seq,la)=>{const o=new Set();for(const X of seq){for(const t of first[X])o.add(t);if(!nul[X])return o}o.add(la);return o};
  const K=(p,d,la)=>p+','+d+','+la;
  const closure=items=>{
    const seen=new Set(items.map(x=>K(x.p,x.d,x.la)));
    for(let i=0;i<items.length;i++){
      const x=items[i],r=prods[x.p].r;
      if(x.d>=r.length||sym[r[x.d]].t)continue;
      const B=r[x.d],f=[...firstSeq(r.slice(x.d+1),x.la)].sort((a,b)=>a-b);
      prods.forEach((q,qi)=>{if(q.l!==B)return;
        for(const t of f){const k=K(qi,0,t);if(!seen.has(k)){seen.add(k);items.push({p:qi,d:0,la:t,f:i})}}});
    }
    return items};
  const setKey=it=>it.map(x=>K(x.p,x.d,x.la)).sort().join('|');
  const coreKey=it=>[...new Set(it.map(x=>x.p+','+x.d))].sort().join('|');
  const states=[],keys=new Map(),trans=[],gt=[];
  const push=(items,nk)=>{states.push({items,nk});keys.set(setKey(items),states.length-1);gt.push({});return states.length-1};
  push(closure([{p:0,d:0,la:tIdx[END],f:-1}]),1);
  for(let s=0;s<states.length;s++){
    if(states.length>200) throw Error('More than 200 states: grammar too large to show.');
    const order=[];
    for(const x of states[s].items){const r=prods[x.p].r;if(x.d<r.length&&!order.includes(r[x.d]))order.push(r[x.d])}
    for(const X of order){
      const k=[];
      for(const x of states[s].items){const r=prods[x.p].r;if(x.d<r.length&&r[x.d]===X)k.push({p:x.p,d:x.d+1,la:x.la,f:-1})}
      const nk=k.length,items=closure(k);
      let to=keys.get(setKey(items)),isNew=false;
      if(to===undefined){to=push(items,nk);isNew=true}
      gt[s][X]=to;trans.push({from:s,sym:X,to,isNew});
    }
  }
  const depth=[0];for(const t of trans)if(t.isNew)depth[t.to]=depth[t.from]+1;
  const groups=[],gOf=[],ck=new Map();
  states.forEach((st,s)=>{const k=coreKey(st.items);if(!ck.has(k)){ck.set(k,groups.length);groups.push([])}gOf[s]=ck.get(k);groups[gOf[s]].push(s)});
  const clrNames=states.map((_,i)=>String(i));
  const lalrNames=groups.map(g=>g.join(states.length>10?'_':''));
  const table=(rows,map,names)=>{
    const act=Array.from({length:rows},()=>Array(terms.length).fill(null)),go=Array.from({length:rows},()=>({})),conf=[],cf=new Map();
    const set=(r,t,a)=>{const c=act[r][t];if(!c){act[r][t]=a;return}
      if(c.type===a.type&&c.val===a.val)return;
      const kind=(c.type==='s'||a.type==='s')?'shift/reduce':(c.type==='r'&&a.type==='r')?'reduce/reduce':'accept/reduce';
      const k=r+','+t,others=cf.get(k)||[];
      if(others.some(o=>o.type===a.type&&o.val===a.val))return;       /* this conflict is already counted */
      conf.push({r,t,kind,a:c,b:a});                  /* keep shift or the smaller rule, list the others */
      const other=(a.type==='s'||(c.type==='r'&&a.type==='r'&&a.val<c.val))?(act[r][t]=a,c):a;
      if(others.length<4)others.push(other);                         /* up to 4 others, like the C program */
      cf.set(k,others)};
    states.forEach((st,s)=>{const r=map[s];
      for(const x of st.items){const pr=prods[x.p];
        if(x.d<pr.r.length){const X=pr.r[x.d];if(sym[X].t)set(r,tIdx[X],{type:'s',val:map[gt[s][X]]})}
        else if(x.p===0)set(r,x.la,{type:'a',val:0});
        else set(r,x.la,{type:'r',val:x.p})}
      for(const A of nts)if(gt[s][A]!==undefined)go[r][A]=map[gt[s][A]]});
    return{rows,names,act,go,conf,cf}};
  const clr=table(states.length,states.map((_,i)=>i),clrNames);
  const lalr=table(groups.length,gOf,lalrNames);
  return{epsName,sym,idx,prods,terms,nts,tIdx,END,first,nul,states,trans,gt,depth,groups,gOf,clr,lalr,firstSeq};
}

function parse(R,T,words){
  const inp=[];
  const TT=R.terms.filter(t=>t!==R.END);
  for(const w of words){if(EPSW.includes(w))continue;            /* "cdd" is read as c d d */
    for(let i=0;i<w.length;){let best=-1,bl=0;for(const t of TT){const n=R.sym[t].n;if(n.length>bl&&w.startsWith(n,i)){best=t;bl=n.length}}
      if(best<0)return{error:`"${w.slice(i)}" is not a terminal of this grammar.`,steps:[],inp:[]};inp.push(best);i+=bl}}
  inp.push(R.END);
  const st=[{s:0,x:-1,id:'b'}],steps=[];let ip=0;
  for(let n=0;n<MAXSTEPS;n++){
    const s=st[st.length-1].s,a=inp[ip],act=T.act[s][R.tIdx[a]];
    const step={stack:st.map(o=>({...o})),ip,cell:[s,R.tIdx[a]]};
    const at=`ACTION[${T.names[s]}, ${R.sym[a].n}]`;
    if(!act){step.text='ERROR';step.kind='err';step.note=`${at} is empty, so the string is rejected.`;steps.push(step);break}
    if(act.type==='s'){step.text='s'+T.names[act.val];step.kind='s';step.note=`${at} = s${T.names[act.val]}: shift '${R.sym[a].n}', push state ${T.names[act.val]}.`;st.push({s:act.val,x:a,id:'tk'+ip,born:n});ip++}
    else if(act.type==='r'){
      const p=R.prods[act.val];step.text=`r${act.val}: ${prodStr(R,act.val)}`;step.kind='r';
      const popped=st.splice(st.length-p.r.length,p.r.length);
      const below=st[st.length-1].s,g=T.go[below][p.l];
      if(g===undefined){step.text+=' (no GOTO)';step.kind='err';steps.push(step);break}
      step.note=`${at} = r${act.val}: pop ${p.r.length} symbol(s) and states, GOTO[${T.names[below]}, ${R.sym[p.l].n}] = ${T.names[g]}.`;
      step.go=[below,p.l];
      st.push({s:g,x:p.l,id:'nt'+n,born:n,kids:popped.map(o=>o.id)})}
    else{step.text='ACCEPTED';step.kind='acc';step.note=`${at} = acc: the input is reduced to the start symbol.`;steps.push(step);break}
    steps.push(step);
  }
  if(steps.length&&!['acc','err'].includes(steps[steps.length-1].kind)){   /* step limit reached */
    const s=st[st.length-1].s;
    steps.push({stack:st.map(o=>({...o})),ip,cell:[s,R.tIdx[inp[ip]]],text:`ERROR: step limit (${MAXSTEPS}) reached`,kind:'err',limit:true,note:'Parsing stopped: too many steps.'});
  }
  return{steps,inp};
}

const prodStr=(R,p)=>{const P=R.prods[p];return `${R.sym[P.l].n} -> ${P.r.length?P.r.map(x=>R.sym[x].n).join(' '):R.epsName}`};
const actStr=(T,a)=>!a?'':a.type==='s'?'s'+T.names[a.val]:a.type==='r'?'r'+a.val:'acc';
const coreTxt=(R,p,d,las)=>{const P=R.prods[p],r=P.r.map(x=>R.sym[x].n);r.splice(d,0,'.');return `[${R.sym[P.l].n}->${r.join('')},${[...las].sort((a,b)=>a-b).map(t=>R.sym[R.terms[t]].n).join('/')}]`};
/* cores of a state, lookaheads joined over 'from' states */
function cores(R,base,from){
  const list=[],map=new Map();
  base.items.forEach((x,i)=>{const k=x.p+','+x.d;if(!map.has(k)){map.set(k,{p:x.p,d:x.d,kern:i<base.nk,la:new Set(),f:x.f});list.push(map.get(k))}});
  for(const s of from)for(const x of R.states[s].items){const c=map.get(x.p+','+x.d);if(c)c.la.add(x.la)}
  return list;
}
const itemsHtml=(R,base,from,lim)=>cores(R,base,from).slice(0,lim).map(c=>`<span class="${c.kern?'k':''}">${esc(coreTxt(R,c.p,c.d,c.la))}</span>`).join('');

function tableHtml(R,T,o={}){
  const n=o.rows===undefined?T.rows:o.rows;
  let h=`<table><thead><tr><th rowspan="2">State</th><th colspan="${R.terms.length}">ACTION</th><th colspan="${R.nts.length}">GOTO</th></tr><tr>${R.terms.map(x=>`<th>${esc(R.sym[x].n)}</th>`).join('')}${R.nts.map(x=>`<th>${esc(R.sym[x].n)}</th>`).join('')}</tr></thead><tbody>`;
  for(let r=0;r<T.rows;r++){
    const hide=r>=n;
    const cls=[r===o.newRow?'newr':'',T===R.lalr&&R.groups[r].length>1?'mrg':''].join(' ');
    h+=`<tr class="${cls}" style="${hide?'visibility:hidden':''}"><td class="st">${esc(T.names[r])}</td>`+T.act[r].map((a,j)=>{
      const c=[T.cf.has(r+','+j)?'cf':a?a.type:'',o.hl&&o.hl[0]===r&&o.hl[1]===j?'hl':''].join(' ');
      return `<td class="${c}">${esc(actStr(T,a))}${T.cf.has(r+','+j)?'/'+T.cf.get(r+','+j).map(o=>esc(actStr(T,o))).join('/'):''}</td>`}).join('')
      +R.nts.map(A=>{const g=T.go[r][A];return `<td class="${o.hg&&o.hg[0]===r&&o.hg[1]===A?'hl':''}">${g===undefined?'':esc(T.names[g])}</td>`}).join('')+'</tr>';
  }
  return h+'</tbody></table>';
}

/* graph layout in a W x H box, columns = BFS depth */
function layout(R,W,H){
  const cols=[];R.states.forEach((_,i)=>{(cols[R.depth[i]]=cols[R.depth[i]]||[]).push(i)});
  const maxD=cols.length-1,maxR=Math.max(...cols.map(c=>c.length));
  const rowH=Math.min(86,(H-30)/maxR),pos=[];
  cols.forEach((c,d)=>c.forEach((i,r)=>{pos[i]={x:maxD?50+d*(W-100)/maxD:W/2,y:15+rowH/2+r*rowH+(maxR-c.length)*rowH/2,w:Math.max(46,String(i).length*10+34),h:Math.min(34,rowH-14)}}));
  return pos;
}
function edgesSvg(R,pos,list,W,H){
  const em=new Map();
  for(const e of list){const k=e.a+'>'+e.b;if(!em.has(k))em.set(k,{a:e.a,b:e.b,s:[],hot:false});const x=em.get(k);x.s.push(R.sym[e.s].n);if(e.hot)x.hot=true}
  let out='',lab='';
  for(const e of em.values()){
    const A=pos[e.a],B=pos[e.b];let d,lx,ly;
    if(e.a===e.b){const x=A.x,y=A.y-A.h/2;d=`M${x-9} ${y}C${x-30} ${y-38} ${x+30} ${y-38} ${x+9} ${y}`;lx=x;ly=y-32}
    else if(R.depth[e.b]>R.depth[e.a]){const x1=A.x+A.w/2,x2=B.x-B.w/2,dx=(x2-x1)/2;d=`M${x1} ${A.y}C${x1+dx} ${A.y} ${x2-dx} ${B.y} ${x2} ${B.y}`;lx=(x1+x2)/2;ly=(A.y+B.y)/2-6}
    else if(R.depth[e.b]===R.depth[e.a]){const x=A.x+A.w/2,qx=x+40+Math.abs(B.y-A.y)*.25,qy=(A.y+B.y)/2;d=`M${x} ${A.y}Q${qx} ${qy} ${B.x+B.w/2} ${B.y}`;lx=(x+2*qx+B.x+B.w/2)/4;ly=qy}
    else{const y1=A.y+A.h/2,y2=B.y+B.h/2,qx=(A.x+B.x)/2,qy=Math.min(H-6,Math.max(y1,y2)+46);d=`M${A.x} ${y1}Q${qx} ${qy} ${B.x} ${y2}`;lx=qx;ly=(y1+2*qy+y2)/4+4}
    out+=`<path d="${d}" fill="none" stroke="${e.hot?'var(--acc)':'var(--mute)'}" stroke-width="${e.hot?3:1.5}" marker-end="url(#${e.hot?'ah':'an'})"/>`;
    lab+=`<text x="${lx}" y="${ly}" text-anchor="middle" font-family="JetBrains Mono,Consolas,monospace" font-size="14" font-weight="600" fill="${e.hot?'var(--acc)':'var(--ink)'}" stroke="var(--pale)" stroke-width="4" paint-order="stroke">${esc(e.s.join(', '))}</text>`;
  }
  return `<svg width="${W}" height="${H}" viewBox="0 0 ${W} ${H}"><defs><marker id="an" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse"><path d="M0 0L10 5L0 10z" fill="var(--mute)"/></marker><marker id="ah" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse"><path d="M0 0L10 5L0 10z" fill="var(--acc)"/></marker></defs>${out}${lab}</svg>`;
}

/* ================= state ================= */
const BS_FIRST=285,BS_CODE=["void buildStates(void) {", "    addItem(&I[0], 0, 0, dollar);                /* I0 = closure([S' -> .S, $]) */", "    closure(&I[0]);", "    nI = 1;", "    for (int i = 0; i < nI; i++) {", "        for (int x = 0; x < nsym; x++) go[i][x] = -1;", "        for (int k = 0; k < I[i].n; k++) {       /* every symbol X after a dot */", "            Item a = I[i].it[k];", "            if (a.dot == len[a.p]) continue;", "            int X = right[a.p][a.dot];", "            if (go[i][X] != -1) continue;", "", "            State s;                             /* s = GOTO(Ii, X): move the dot over X */", "            s.n = 0;", "            for (int m = 0; m < I[i].n; m++) {", "                Item b = I[i].it[m];", "                if (b.dot < len[b.p] && right[b.p][b.dot] == X) addItem(&s, b.p, b.dot + 1, b.la);", "            }", "            closure(&s);", "", "            int j = 0;                           /* old state or new state? */", "            while (j < nI && !same(&I[j], &s, 0)) j++;", "            if (j == nI) {", "                if (nI == MAXS) error(\"too many states (max 150)\");", "                I[nI++] = s;", "            }", "            go[i][X] = j;", "            edgeFrom[nedge] = i; edgeSym[nedge] = X; edgeTo[nedge] = j; nedge++;", "        }", "    }", "}"];   /* buildStates() copied from clr_lalr.c */
let R=null,P=null,PT=null,cur=0,sub=0,names=['','','',''];
const STEPS=[['Grammar',[5]],['FIRST',[5]],['Closure',[6]],['GOTO',[7,8]],['Table',[9]],['LALR',[10,11,12]],['Parse',[13,14]]];   /* slide indices (0 = course title card) */
const tracker=()=>{const at=STEPS.findIndex(x=>x[1].includes(cur)),past=cur>14;   /* where we are in the algorithm */
  return `<div class="track">${STEPS.map((x,i)=>`${i?'<i></i>':''}<span class="${x[1].includes(cur)?'now':past||(at>=0&&i<at)?'done':''}">${x[0]}</span>`).join('')}</div>`};
const frame=(kick,title,body,cls='')=>`<section class="slide ${cls}"><div class="top"><div class="kick">${kick}</div>${tracker()}</div><h2 class="ttl">${title}</h2>${body}<div class="foot"><span>Group 6 · CLR(1) / LALR(1) Parser Generator</span><span>${cur+1} / ${SLIDES.length}</span></div></section>`;
const decClr=()=>R.clr.conf.length?`<span class="bad">Not CLR(1): ${R.clr.conf.length} conflict(s), the grammar is not LR(1)</span>`:'CLR(1) (no conflict)';
const decLalr=()=>!R.lalr.conf.length?'LALR(1) (no conflict after merging)':R.clr.conf.length?`<span class="bad">Not LALR(1): ${R.lalr.conf.length} conflict(s)</span>`:`<span class="bad">Not LALR(1): merging made ${R.lalr.conf.length} reduce/reduce conflict(s)</span>`;
const confList=T=>T.conf.map(x=>`<div class="bad mono" style="font-size:14px">${x.kind} conflict in state ${esc(T.names[x.r])} on '${esc(R.sym[R.terms[x.t]].n)}': ${esc(actStr(T,x.a))} vs ${esc(actStr(T,x.b))}</div>`).join('');

/* ================= slides ================= */
const SLIDES=[
{ /* 0 course title card: lecturer, members, USTC logo */
  steps:()=>1,
  html:()=>`<section class="slide titlecard">
    <h1 class="tc-title">Compiler Lab | CSE 322</h1>
    <div class="tc-card">
      <div class="tc-left">
        <div class="tc-sec">Presenting to</div>
        <div class="tc-name">Shazeda Sultana Oni</div>
        <div class="tc-sub">Lecturer<br>Dept. of CSE, FSET</div>
        <div class="tc-sec tc-by">Presented By</div>
        <div class="tc-rows">${[['Mahir Faisal','24010116'],['Jotika Das','24010137'],['Aishwaria Mitra','24010109'],['Humaira Begum','24010108']]
          .map(([n,id])=>`<div><span>${n}</span><span>Id : ${id}</span></div>`).join('')}</div>
      </div>
      <img class="tc-logo" src="ustc-logo.png" alt="USTC logo" onerror="this.style.display='none'">
    </div>
  </section>`},
{ /* 1 title */
  steps:()=>1,
  html:()=>`<section class="slide cover intro"><div>
    <div class="kick">Group 6 · Compiler Design Lab · CLO2</div>
    <h1 class="ttl" style="margin-top:18px">CLR(1) / LALR(1) Parser Generator</h1>
    <p class="lead">Canonical LR(1) item sets, ACTION/GOTO tables, conflict detection, LALR(1) merging and a live shift/reduce parser.</p>
    <div class="hint"><kbd>→</kbd> next &nbsp; <kbd>E</kbd> edit grammar live &nbsp; <kbd>F</kbd> full screen</div>
  </div>${coverArt()}</section>`},
{ /* 2 objectives */
  steps:()=>4,
  html:s=>frame('Our task','What the program does',`<div class="body" style="flex-direction:column;gap:14px">${[
    ['Read and augment','Read a grammar, add S\' → S and build the canonical LR(1) item sets (closure + goto).'],
    ['ACTION / GOTO table','Build the CLR(1) parsing table and report every shift/reduce or reduce/reduce conflict.'],
    ['Parse with a stack','Parse an input string and print the stack trace step by step.'],
    ['Merge into LALR(1)','Merge CLR(1) states with the same core, build the LALR(1) table and compare the number of states.']]
    .map((t,i)=>i<=s?`<div class="card ${i===s?'rise':''}" style="display:flex;gap:22px;align-items:center;view-transition-name:obj${i}"><div class="big cob" style="width:60px">${i+1}</div><div><h3>${t[0]}</h3><div style="font-size:18px">${t[1]}</div></div></div>`:'').join('')}</div>`)},
{ /* 3 theory */
  steps:()=>1,
  html:()=>frame('Theory','LR(1) items in one slide',`<div class="body" style="display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:16px">
    <div class="card"><h3>LR(1) item</h3><div class="it">[A → α · β , <span class="acc">a</span>]</div><div>A production, a dot showing how much is seen, and a <b>lookahead</b> terminal a. Reduce A → α only if the next input is a.</div></div>
    <div class="card"><h3>Closure</h3><div class="it">[A → α · B β , a] ⇒ add [B → · γ , b]</div><div>for every production B → γ and every b in <b>FIRST(β a)</b>.</div></div>
    <div class="card"><h3>GOTO(I, X)</h3><div>Take the items of I with X after the dot, move the dot over X, then take the closure. New sets become new states.</div></div>
    <div class="card"><h3>CLR(1) vs LALR(1)</h3><div><b>CLR(1)</b>: canonical collection, most powerful, many states.<br><b>LALR(1)</b>: merge states with the same core (items without lookahead). Fewer states; can add reduce/reduce conflicts, never shift/reduce.</div></div></div>`)},
{ /* 4 live input */
  live:true,
  steps:()=>1,
  html:()=>frame('Input · live','Type a grammar and watch it build',`<div class="body"><div class="col" style="width:440px;flex:none"><div id="edSlot"></div></div><div class="live" id="live">${liveHtml()}</div></div>`)},
{ /* 5 augmented + FIRST */
  steps:()=>1,
  html:()=>frame('Step 1','Augmented grammar and FIRST sets',`<div class="body">
    <div class="card" style="flex:1;view-transition-name:gram"><h3>Productions (augmented)</h3><div class="it">${R.prods.map((_,i)=>`<div><b class="cob">${i})</b> ${esc(prodStr(R,i))}</div>`).join('')}</div>
      <div class="mute" style="margin-top:10px">Production 0, ${esc(R.sym[R.prods[0].l].n)} → ${esc(R.sym[R.prods[0].r[0]].n)}, tells the parser when to accept. $ is the end marker.</div></div>
    <div class="card" style="flex:1"><h3>FIRST sets</h3><div class="it">${R.nts.map(A=>`<div>FIRST(${esc(R.sym[A].n)}) = { ${esc([...R.first[A]].sort((a,b)=>a-b).map(t=>R.sym[R.terms[t]].n).concat(R.nul[A]?[R.epsName]:[]).join(', '))} }</div>`).join('')}</div>
      <div class="mute" style="margin-top:10px">Used for lookaheads: closure adds [B → ·γ, b] for b in FIRST(β a).</div>
      <h3 style="margin-top:16px">Symbols</h3><div class="it">Terminals: ${esc(R.terms.map(t=>R.sym[t].n).join(' '))}<br>Non-terminals: ${esc(R.nts.map(t=>R.sym[t].n).join(' '))}</div></div></div>`)},
{ /* 6 closure of I0 */
  steps:()=>cores(R,R.states[0],[0]).length,
  html:s=>{
    const cs=cores(R,R.states[0],[0]),c=cs[s];
    let why;
    if(s===0) why=`<div style="font-size:19px">Start with the kernel item <span class="mono k">${esc(coreTxt(R,c.p,c.d,c.la))}</span>.</div><div class="mute" style="margin-top:8px">The dot is before ${esc(R.sym[R.prods[0].r[0]].n)}, a non-terminal, so closure must add its productions.</div>`;
    else{
      const par=R.states[0].items[c.f],pr=R.prods[par.p],B=R.sym[pr.r[par.d]].n,beta=pr.r.slice(par.d+1).map(x=>R.sym[x].n);
      why=`<div style="font-size:18px">From <span class="mono">${esc(coreTxt(R,par.p,par.d,[par.la]))}</span></div>
      <div class="it" style="margin-top:8px">B = <b>${esc(B)}</b>, β = ${esc(beta.join(' ')||'eps')}, a = ${esc(R.sym[R.terms[par.la]].n)}</div>
      <div class="it">FIRST(${esc((beta.join(' ')+' '+R.sym[R.terms[par.la]].n).trim())}) = { ${esc([...R.firstSeq(pr.r.slice(par.d+1),par.la)].sort((a,b)=>a-b).map(t=>R.sym[R.terms[t]].n).join(', '))} }</div>
      <div style="font-size:18px;margin-top:8px">⇒ add <span class="mono acc">${esc(coreTxt(R,c.p,c.d,c.la))}</span></div>`}
    return frame('Step 2 · closure',`Building I0 = closure([${esc(R.sym[R.prods[0].l].n)}→·${esc(R.sym[R.prods[0].r[0]].n)}, $])`,`<div class="body">
      <div class="card" style="flex:1.1;align-self:flex-start;view-transition-name:st-0;background:var(--bg);border:2px solid var(--cob)"><h3 class="cob">I0</h3><div class="it" style="display:flex;flex-direction:column;align-items:flex-start;gap:4px;font-size:21px">${cs.slice(0,s+1).map((x,i)=>`<span class="${x.kern?'k':''} ${i===s?'new':''}">${esc(coreTxt(R,x.p,x.d,x.la))}</span>`).join('')}</div></div>
      <div class="card" style="flex:1;align-self:flex-start"><h3>Why this item? (${s+1} of ${cs.length})</h3>${why}
        <div class="mute" style="margin-top:18px">Rule: [A → α · B β , a] ⇒ add [B → · γ , b] for each b in FIRST(β a). Repeat until nothing new is added.</div></div></div>`)}},
{ /* 7 goto graph + the C code that runs each step */
  steps:()=>R.trans.length+1,
  html:s=>{
    const W=630,H=430,pos=layout(R,W,H),vis=new Set([0]);
    for(let k=0;k<s;k++)vis.add(R.trans[k].to);
    const cur=s>0?R.trans[s-1]:null;
    const list=R.trans.slice(0,s).map((t,k)=>({a:t.from,b:t.to,s:t.sym,hot:k===s-1}));
    const nodes=R.states.map((_,i)=>vis.has(i)?`<div class="node ${cur&&cur.to===i?'hot':cur&&cur.from===i?'from':''}" style="left:${pos[i].x-pos[i].w/2}px;top:${pos[i].y-pos[i].h/2}px;width:${pos[i].w}px;height:${pos[i].h}px;view-transition-name:st-${i}">I${i}</div>`:'').join('');
    const cap=!cur?`<b>I0</b> is the start state. Each step computes one GOTO(I, X).`
      :`GOTO(I${cur.from}, ${esc(R.sym[cur.sym].n)}) = <b class="acc">I${cur.to}</b> ${cur.isNew?'· new state':'· already exists'}<br><span class="it" style="font-size:13px">${itemsHtml(R,R.states[cur.to],[cur.to],4)}</span>`;
    /* which lines of buildStates() run in this step (line numbers of clr_lalr.c) */
    const L0=BS_FIRST, on=new Set(), dim=new Set();
    if(!cur)[1,2,3].forEach(k=>on.add(L0+k));
    else{[4,9,12,16,18,21,26,27].forEach(k=>on.add(L0+k));
      if(cur.isNew)[22,24].forEach(k=>on.add(L0+k));else [22,23,24,25].forEach(k=>dim.add(L0+k));}
    const kern=cur?cores(R,R.states[cur.to],[cur.to]).filter(c=>c.kern).map(c=>esc(coreTxt(R,c.p,c.d,c.la))).join(' '):'';
    const nBefore=cur?Math.max(...[0,...R.trans.slice(0,s-1).map(t=>t.to)])+1:1;
    const vals=!cur?`I0 = closure([${esc(R.sym[R.prods[0].l].n)}->.${esc(R.sym[R.prods[0].r[0]].n)},$]) &nbsp;·&nbsp; nI = 1`
      :`i = ${cur.from} &nbsp;·&nbsp; X = ${esc(R.sym[cur.sym].n)} &nbsp;·&nbsp; moved dot: ${kern}<br>j = ${cur.to} ${cur.isNew?`= nI → new state, nI becomes ${nBefore+1}`:`→ same(I${cur.to}, s) is true, state reused`} &nbsp;·&nbsp; go[${cur.from}][${esc(R.sym[cur.sym].n)}] = ${cur.to}`;
    const code=BS_CODE.map((t,k)=>{const n=L0+k,line=t.replace(/\s*\/\*.*\*\/\s*$/,'').replace(/^ +/,m=>' '.repeat(m.length/2));   /* no comments, half indent */
      return line.trim()?`<div class="cl ${on.has(n)?'on':dim.has(n)?'dim':''}"><span>${n}</span>${esc(line)}</div>`:''}).join('');
    return frame('Step 3 · goto',`Canonical LR(1) collection · ${vis.size} of ${R.states.length} states`,`<div class="body" style="gap:18px">
      <div class="col" style="flex:none;width:${W}px"><div class="graph" style="width:${W}px;height:${H}px">${edgesSvg(R,pos,list,W,H)}${nodes}</div><div style="font-size:16px">${cap}</div></div>
      <div class="col" style="flex:1;gap:8px"><div class="mute" style="font-weight:600;font-size:14px">clr_lalr.c · buildStates()</div>
        <div class="code" style="view-transition-name:code">${code}</div>
        <div class="card" style="padding:8px 12px;font:13px/1.5 'JetBrains Mono',Consolas,monospace">${vals}</div></div></div>`)}},
{ /* 8 CLR states list */
  steps:()=>1,
  html:()=>{const n=R.states.length,sm=n>14;return frame('Step 3 · result',`CLR(1) states (${n})`,`<div class="body" style="flex-direction:column;gap:${sm?2:6}px;flex-wrap:wrap;align-content:flex-start">${R.states.map((st,i)=>`<div class="mono" style="font-size:${sm?12:16}px;width:max-content;max-width:${sm?'50%':'100%'};view-transition-name:st-${i}"><b class="cob">I${i}:</b> <span class="it" style="font-size:inherit;line-height:1.4">${itemsHtml(R,st,[i])}</span></div>`).join('')}</div>`)}},
{ /* 9 CLR table row by row */
  steps:()=>R.clr.rows,
  html:s=>{
    const reasons=rowReasons(R,s),last=s===R.clr.rows-1;
    return frame('Step 4 · table',`CLR(1) ACTION / GOTO table`,`<div class="body"><div class="col" style="flex:none;max-width:62%"><div class="tw ${R.clr.rows>12?'compact':''}">${tableHtml(R,R.clr,{rows:s+1,newRow:s})}</div></div>
      <div class="col" style="flex:1"><div class="card"><h3>Row ${s}: from the items of I${s}</h3>${reasons.map(t=>`<div class="mono" style="font-size:14.5px;margin:3px 0">${t}</div>`).join('')}</div>
      ${last?`<div class="card rise"><h3>Decision</h3><div style="font-size:19px;font-weight:600">${decClr()}</div>${confList(R.clr)}</div>`:`<div class="mute">Shift: dot before a terminal. Reduce: dot at the end, on the lookahead. Accept: [${esc(R.sym[R.prods[0].l].n)}→${esc(R.sym[R.prods[0].r[0]].n)}·, $]. Two different actions in one cell = conflict.</div>`}</div></div>`)}},
{ /* 10 merge */
  steps:()=>3,
  html:s=>{
    const merged=R.groups.filter(g=>g.length>1);
    let cards,cap;
    if(s<2){
      cards=R.states.map((st,i)=>{const g=R.gOf[i],m=R.groups[g].length>1&&s===1;
        return `<div class="sc" style="view-transition-name:st-${i};${m?`background:var(--g${g%6});border-color:transparent`:''}"><b>I${i}</b>${m?`<span class="tag">same core as ${R.groups[g].filter(x=>x!==i).map(x=>'I'+x).join(', ')}</span>`:''}${cores(R,st,[i]).map(c=>esc(coreTxt(R,c.p,c.d,c.la))).join('<br>')}</div>`}).join('');
      cap=s===0?`${R.states.length} CLR(1) states. Which ones have the same core (same items if we ignore lookaheads)?`
        :merged.length?`Same core: ${merged.map(g=>g.map(x=>'I'+x).join(' + ')).join(', ')}`:'No two states have the same core, so nothing merges.';
    }else{
      cards=R.groups.map((g,gi)=>`<div class="sc" style="view-transition-name:st-${g[0]};${g.length>1?`background:var(--g${gi%6});border-color:transparent`:''}"><b>I${esc(R.lalr.names[gi])}</b>${g.slice(1).map(x=>`<span class="ghost" style="view-transition-name:st-${x}"></span>`).join('')}${cores(R,R.states[g[0]],g).map(c=>esc(coreTxt(R,c.p,c.d,c.la))).join('<br>')}</div>`).join('');
      cap=merged.length?`Merged: ${merged.map(g=>`${g.map(x=>'I'+x).join('+')} = I${R.lalr.names[R.gOf[g[0]]]}`).join(', ')} → <b class="acc">${R.groups.length} states</b> (lookaheads joined)`:`LALR(1) has the same ${R.groups.length} states.`;
    }
    return frame('Step 5 · LALR(1)',s<2?'Find states with the same core':merged.length?'Merge them into LALR(1) states':'Nothing to merge: LALR(1) = CLR(1)',`<div style="font-size:19px">${cap}</div><div class="cards ${R.states.length<=12?'roomy':''}" style="flex:1">${cards}</div>`)}},
{ /* 11 LALR table */
  steps:()=>1,
  html:()=>frame('Step 5 · table','LALR(1) ACTION / GOTO table',`<div class="body"><div class="col enter-a" style="flex:none;max-width:62%"><div class="tw ${R.lalr.rows>12?'compact':''}">${tableHtml(R,R.lalr)}</div></div>
    <div class="col enter-b" style="flex:1"><div class="card"><h3>Decision</h3><div style="font-size:19px;font-weight:600">${decLalr()}</div>${confList(R.lalr)}</div>
    <div class="mute">${R.groups.some(g=>g.length>1)?`Shaded rows are merged states. A shift goes to the merged state, e.g. s${esc(R.lalr.names[R.groups.findIndex(g=>g.length>1)])}.`:'No states were merged, so this table is the same as the CLR(1) table.'}</div></div></div>`)},
{ /* 12 comparison */
  steps:()=>1,
  html:()=>{const c=R.states.length,l=R.groups.length;return frame('Result',`CLR(1) ${c} states vs LALR(1) ${l} states`,`<div class="body" style="flex-direction:column;justify-content:center;gap:22px">
    <div><div class="mute" style="font-weight:600;margin-bottom:6px">CLR(1)</div><div class="bar" style="width:100%;background:var(--cob)">${c} states</div></div>
    <div><div class="mute" style="font-weight:600;margin-bottom:6px">LALR(1)</div><div class="bar" style="width:${Math.max(12,100*l/c)}%;background:var(--acc)">${l} states</div></div>
    <div style="display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:16px">
      <div class="card"><div class="big">${c-l}</div><div>states saved by merging</div></div>
      <div class="card"><h3>CLR(1)</h3><div style="font-size:18px;font-weight:600">${decClr()}</div></div>
      <div class="card"><h3>LALR(1)</h3><div style="font-size:18px;font-weight:600">${decLalr()}</div></div></div>
    <div class="mute">LALR(1) has the same number of states as LR(0)/SLR(1), so tools like yacc and bison use it.</div></div>`)}},
{ /* 13 parse animation */
  steps:()=>Math.max(1,P.steps.length),
  html:s=>{
    if(P.error||!P.steps.length)return frame('Step 6 · parse','Parsing the input',`<div class="card bad" style="font-size:20px">${esc(P.error||'Type an input string.')}</div>`);
    const S=P.steps[s],T=PT;
    const tape=P.inp.map((x,i)=>i>=S.ip?`<span style="view-transition-name:tk${i}">${esc(R.sym[x].n)}</span>`:'').join('');
    const stack=S.stack.map((o,i)=>(i?`<span style="view-transition-name:${o.id}">${esc(R.sym[o.x].n)}${o.kids&&o.born===s-1?o.kids.map(k=>`<span class="ghost" style="view-transition-name:${k}"></span>`).join(''):''}</span>`:'')+`<span class="stn" style="view-transition-name:sp${i}">${esc(T.names[o.s])}</span>`).join('');
    return frame('Step 6 · parse',`Parsing ${P.inp.length>1?`“${esc(P.inp.slice(0,-1).map(x=>R.sym[x].n).join(' '))}”`:'the empty string'} · step ${s+1} of ${P.steps.length}`,`<div class="body">
      <div class="col" style="flex:1"><div class="mute" style="font-weight:600">Input</div><div class="tape">${tape}</div>
      <div class="mute" style="font-weight:600">Stack (bottom → top)</div><div class="stack">${stack}</div>
      <div class="act ${S.kind==='acc'?'cob':S.kind==='err'?'bad':'acc'}" style="margin-top:10px">${esc(S.text)}</div><div style="font-size:18px">${esc(S.note)}</div>
      <div class="card" style="margin-top:auto;padding:12px 16px"><h3 style="font-size:15px;margin-bottom:6px">Recent steps</h3><table style="font-size:13px;box-shadow:none;width:100%"><tbody>${P.steps.slice(Math.max(0,s-4),s+1).map((st,k,arr)=>`<tr${k===arr.length-1?' class="newr"':''}><td style="text-align:left">${esc(st.stack.map((o,j)=>(j?R.sym[o.x].n+' ':'')+T.names[o.s]).join(' '))}</td><td style="text-align:right">${esc(P.inp.slice(st.ip).map(x=>R.sym[x].n).join(' '))}</td><td style="text-align:left;font-weight:600">${esc(st.text)}</td></tr>`).join('')}</tbody></table></div></div>
      <div class="col" style="flex:none;max-width:48%"><div class="mute" style="font-weight:600">${T===R.lalr?'LALR(1)':'CLR(1)'} table</div><div class="${T.rows>10?'compact':''}" style="overflow:auto">${tableHtml(R,T,{hl:S.cell,hg:S.go})}</div></div></div>`)}},
{ /* 14 trace */
  steps:()=>1,
  html:()=>frame('Step 6 · output',P.error||!P.steps.length?'Stack trace':`Stack trace · ${P.inp.length>1?`“${esc(P.inp.slice(0,-1).map(x=>R.sym[x].n).join(' '))}”`:'empty string'} ${P.steps[P.steps.length-1].kind==='acc'?'accepted':P.steps[P.steps.length-1].limit?'stopped':'rejected'}`,P.error||!P.steps.length?`<div class="card bad">${esc(P.error||'No input string.')}</div>`:`<div class="${P.steps.length>14?'compact':''}" style="overflow:auto;flex:none;max-height:540px"><table style="font-size:${P.steps.length>14?13:18}px"><thead><tr><th style="text-align:left">Stack</th><th style="text-align:right">Input</th><th style="text-align:left">Action</th></tr></thead><tbody>${P.steps.map((s,i)=>`<tr class="${i===P.steps.length-1?'newr':''}"><td style="text-align:left">${esc(s.stack.map((o,j)=>(j?R.sym[o.x].n+' ':'')+PT.names[o.s]).join(' '))}</td><td style="text-align:right">${esc(P.inp.slice(s.ip).map(x=>R.sym[x].n).join(' '))}</td><td style="text-align:left;font-weight:600">${esc(s.text)}</td></tr>`).join('')}</tbody></table></div><div style="font-size:20px;font-weight:600">Result: ${P.steps[P.steps.length-1].kind==='acc'?'the string is <span class="cob">ACCEPTED</span>':P.steps[P.steps.length-1].limit?'<span class="bad">parsing stopped (step limit)</span>':'the string is <span class="bad">REJECTED</span>'}</div>`)},
{ /* 15 code structure */
  steps:()=>1,
  html:()=>frame('Implementation','clr_lalr.c in six parts',`<div class="body" style="display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:14px">${[
    ['1 · Grammar','readGrammar, addAlt, addToken, add','Symbols get numbers; production p is left[p] → right[p][0..len[p]-1]. Adds S\' → S and $. # = epsilon.'],
    ['2 · FIRST','computeFirst, firstOf','first[X][t] and nullable[X], repeated until nothing changes.'],
    ['3 · Item sets','closure, buildStates','Item {p, dot, la}; states I[0], I[1] …; GOTO moves the dot; same() finds old states.'],
    ['4 · Table','buildTable, setCell','shift / reduce / accept / goto; a cell with two actions is a conflict.'],
    ['5 · LALR','merge, same(…, core)','States with the same core merge; buildTable again with grp[].'],
    ['6 · Parser','parse','st[] = state stack, sy[] = symbol stack; shift pushes, reduce pops len[p] then GOTO.']]
    .map(x=>`<div class="card"><h3>${x[0]}</h3><div class="mono cob" style="font-size:14px;margin-bottom:6px">${x[1]}</div><div>${x[2]}</div></div>`).join('')}</div>`)},
{ /* 16 key code */
  steps:()=>1,
  html:()=>frame('Implementation','The two key loops',`<div class="body"><div class="col" style="flex:1"><h3>closure()</h3><pre>${esc(`void closure(State *s) {
  int f[MAX];
  for (int i = 0; i < s->n; i++) {   /* n grows */
    Item a = s->it[i];
    if (a.dot == len[a.p] || term[right[a.p][a.dot]])
      continue;           /* dot not before B */
    int B = right[a.p][a.dot];
    firstOf(&right[a.p][a.dot + 1],
            len[a.p] - a.dot - 1, a.la, f);
    for (int p = 0; p < nprod; p++)
      if (left[p] == B)
        for (int t = 0; t < nsym; t++)
          if (f[t]) addItem(s, p, 0, t);
  }
}`)}</pre></div><div class="col" style="flex:1"><h3>parse() main step</h3><pre>${esc(`int s = st[top], a = in[ip], v = T->val[s][a];
char type = T->type[s][a];
if (type == 's') {          /* SHIFT */
  top++; sy[top] = a; st[top] = v; ip++;
} else if (type == 'r') {   /* REDUCE by rule v */
  top -= len[v];
  top++; sy[top] = left[v];
  st[top] = T->val[st[top - 1]][left[v]];
} else if (type == 'a') {   /* ACCEPT */
  printf("ACCEPTED");
} else printf("ERROR");`)}</pre></div></div>`)},
{ /* 17 end */
  steps:()=>1,
  html:()=>`<section class="slide cover"><div>
    <div class="kick">Group 6</div>
    <h1 class="ttl" style="margin-top:18px">Thank you.<br>Questions?</h1>
    <p class="lead">Results for the grammar on screen right now:</p>
    <div class="stats"><div><b>${R.states.length}</b><span>CLR(1) states</span></div><div><b class="acc">${R.groups.length}</b><span>LALR(1) states</span></div><div><b class="${R.lalr.conf.length?'bad':''}">${R.lalr.conf.length}</b><span>LALR(1) conflicts</span></div></div>
  </div>${coverArt()}</section>`}
];

/* title-slide picture: I0 and its GOTO transitions for the current grammar */
function coverArt(){
  const out=R.trans.filter(t=>t.from===0).slice(0,5),W=440,H=330,y0=H/2;
  const ys=out.map((_,i)=>out.length>1?44+i*(H-88)/(out.length-1):y0);
  const edges=out.map((t,i)=>{const x1=104,x2=W-104,y2=ys[i],dx=(x2-x1)/2,hot=i===out.length-1;
    return `<path d="M${x1} ${y0}C${x1+dx} ${y0} ${x2-dx} ${y2} ${x2-4} ${y2}" fill="none" stroke="${hot?'var(--acc)':'#94a3b8'}" stroke-width="${hot?2.6:1.6}" marker-end="url(#${hot?'cvh':'cvn'})"/>
      <text x="${(x1+x2)/2}" y="${(y0+y2)/2-8}" text-anchor="middle" font-family="JetBrains Mono,Consolas,monospace" font-size="15" font-weight="600" fill="${hot?'var(--acc)':'#0f172a'}" stroke="#f6f8fb" stroke-width="5" paint-order="stroke">${esc(R.sym[t.sym].n)}</text>`}).join('');
  const box=(x,y,w,h,label,fill,stroke,sw)=>`<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="11" fill="${fill}" stroke="${stroke}" stroke-width="${sw}"/><text x="${x+w/2}" y="${y+h/2+5}" text-anchor="middle" font-family="JetBrains Mono,Consolas,monospace" font-size="15" font-weight="700" fill="#0f172a">${label}</text>`;
  const nodes=box(40,y0-22,64,44,'I0','#fff','var(--cob)',2.2)+out.map((t,i)=>box(W-104,ys[i]-19,64,38,'I'+t.to,i===out.length-1?'var(--accp)':'#fff',i===out.length-1?'var(--acc)':'#cbd5e1',i===out.length-1?2.2:1.4)).join('');
  return `<div class="art"><svg viewBox="0 0 ${W} ${H}" width="100%" role="img" aria-label="State I0 and its GOTO transitions"><defs>
    <marker id="cvn" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path d="M0 0L10 5L0 10z" fill="#94a3b8"/></marker>
    <marker id="cvh" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path d="M0 0L10 5L0 10z" fill="var(--acc)"/></marker></defs>${edges}${nodes}</svg>
    <div class="cap">GOTO from I0 for the current grammar · ${R.states.length} CLR(1) states, ${R.groups.length} LALR(1)</div></div>`;
}

function rowReasons(R,i){
  const out=new Set(),st=R.states[i];
  for(const c of cores(R,st,[i])){
    const P=R.prods[c.p],t=esc(coreTxt(R,c.p,c.d,c.la)),las=[...c.la].sort((a,b)=>a-b).map(x=>esc(R.sym[R.terms[x]].n)).join(', ');
    if(c.d<P.r.length){const X=P.r[c.d];if(R.sym[X].t)out.add(`${t} → <b>shift</b> on ${esc(R.sym[X].n)}: s${R.gt[i][X]}`)}
    else if(c.p===0)out.add(`${t} → <b>accept</b> on $`);
    else out.add(`${t} → <b>reduce r${c.p}</b> on ${las}`);
  }
  for(const A of R.nts)if(R.gt[i][A]!==undefined)out.add(`GOTO on ${esc(R.sym[A].n)} → ${R.gt[i][A]}`);
  if(!out.size)out.add('No actions.');
  return [...out].slice(0,8);
}

function liveHtml(){
  if(!R)return '';
  const c=R.states.length,l=R.groups.length,last=P.steps[P.steps.length-1];
  const res=P.error?`<span class="bad">${esc(P.error)}</span>`:last&&last.kind==='acc'?'<span class="cob">ACCEPTED</span>':last&&last.limit?'<span class="bad">STOPPED (step limit)</span>':'<span class="bad">REJECTED</span>';
  return `<div class="card"><div class="num">${R.prods.length}</div><div>productions (with S')</div></div>
  <div class="card"><div class="num">${c}</div><div>CLR(1) states</div></div>
  <div class="card"><div class="num acc">${l}</div><div>LALR(1) states</div></div>
  <div class="card"><div class="num ${R.lalr.conf.length?'bad':''}">${R.clr.conf.length}/${R.lalr.conf.length}</div><div>conflicts CLR/LALR</div></div>
  <div class="card" style="grid-column:span 2"><h3>Augmented grammar</h3><div class="mono" style="font-size:14px">${R.prods.map((_,i)=>`${i}) ${esc(prodStr(R,i))}`).join('<br>')}</div>
    <h3 style="margin-top:10px">Decisions</h3><div style="font-size:14px">${decClr()}<br>${decLalr()}</div></div>
  <div class="card" style="grid-column:span 2"><h3>Parse: ${res}</h3><div class="mono" style="font-size:12.5px;line-height:1.55">${P.steps.slice(0,11).map(s=>`${esc(s.stack.map((o,j)=>(j?R.sym[o.x].n+' ':'')+PT.names[o.s]).join(' '))} <span class="mute">|</span> ${esc(P.inp.slice(s.ip).map(x=>R.sym[x].n).join(' '))} <span class="mute">|</span> <b>${esc(s.text)}</b>`).join('<br>')}${P.steps.length>11?'<br>…':''}</div></div>`;
}

/* ===== END OF VERBATIM BLOCK (lines 175-603 of presentation.html). Controller below. ===== */

/* ================= React controller ================= */
let stageEl = null, editorEl = null, parkEl = null, drawerSlotEl = null;
let gSrc = PRESETS[0][1], wSrc = PRESETS[0][2];
let errText = '', tmr = null, busy = false, inited = false;
const listeners = new Set();

function snapshot() {
  const steps = SLIDES[cur].steps();
  return {
    cur, sub, total: SLIDES.length, steps,
    error: errText, g: gSrc, w: wSrc,
    clrStates: R ? R.states.length : 0,
    lalrStates: R ? R.groups.length : 0,
    clrConf: R ? R.clr.conf.length : 0,
    lalrConf: R ? R.lalr.conf.length : 0
  };
}

function notify() {
  const s = snapshot();
  for (const fn of listeners) fn(s);
}

function placeEditor() {
  if (!editorEl) return;
  const slot = stageEl && stageEl.querySelector('#edSlot');
  if (slot) {
    if (editorEl.parentNode !== slot) slot.appendChild(editorEl);
    return;
  }
  if (drawerSlotEl) {
    if (editorEl.parentNode !== drawerSlotEl) drawerSlotEl.appendChild(editorEl);
    return;
  }
  if (parkEl && editorEl.parentNode !== parkEl) parkEl.appendChild(editorEl);
}

function render() {
  if (!stageEl) return;
  stageEl.innerHTML = SLIDES[cur].html(sub);
  placeEditor();
  const nr = stageEl.querySelector('tr.newr'), box = nr && nr.closest('.tw');
  if (box) box.scrollTop = Math.max(0, nr.offsetTop - box.clientHeight + nr.offsetHeight + 30);
  for (const m of stageEl.querySelectorAll('.mem')) m.addEventListener('input', e => {
    names[+e.target.dataset.i] = e.target.value;
    save();
  });
  try { history.replaceState(null, '', '#slide-' + (cur + 1)); } catch (e) {}
  notify();
}

function go(n, s, anim = true) {
  const nc = Math.max(0, Math.min(SLIDES.length - 1, n));
  const sameSlide = nc === cur;
  cur = nc;
  sub = Math.max(0, Math.min(SLIDES[cur].steps() - 1, s));
  // Morph on every navigation. For jumps BETWEEN slides, inline-named
  // elements (state cards, chips, code …) are flattened into the root
  // snapshot so outgoing cards can't smear over the incoming layout —
  // only the shared chrome (kick, ttl) glides. Within one slide the
  // names stay live, so sub-step morphs (merge, rows, parse tokens) play.
  // Tables are never named (see slides.css), so they always cut cleanly.
  if (anim && !busy && document.startViewTransition && !matchMedia('(prefers-reduced-motion: reduce)').matches) {
    busy = true;
    if (!sameSlide && stageEl) stageEl.classList.add('cutover');
    const t = document.startViewTransition(render);
    t.finished.catch(() => {}).then(() => { busy = false; if (stageEl) stageEl.classList.remove('cutover'); });
    t.ready.catch(() => {}); t.updateCallbackDone.catch(() => {});
  } else render();
}

const next = () => { if (sub < SLIDES[cur].steps() - 1) go(cur, sub + 1); else if (cur < SLIDES.length - 1) go(cur + 1, 0); };
const prev = () => { if (sub > 0) go(cur, sub - 1); else if (cur > 0) go(cur - 1, SLIDES[cur - 1].steps() - 1); };
const showAll = () => go(cur, SLIDES[cur].steps() - 1);

function compute() {
  try { R = analyze(gSrc); errText = ''; }
  catch (e) { errText = e.message; notify(); if (!R) return false; }
  if (R.lalr.conf.length === 0) PT = R.lalr;
  else if (R.clr.conf.length === 0) PT = R.clr;
  else PT = null;
  P = PT ? parse(R, PT, wSrc.trim().split(/\s+/).filter(Boolean)) : { error: 'Parsing unavailable: the grammar has conflicts in both CLR(1) and LALR(1).', steps: [], inp: [] };
  if (P.error) errText = P.error;
  notify();
  return true;
}

function save() {
  try { localStorage.setItem('lr1deck', JSON.stringify({ g: gSrc, w: wSrc, names })); } catch (e) {}
}

function setInput(g, w) {
  gSrc = g; wSrc = w;
  clearTimeout(tmr);
  tmr = setTimeout(() => {
    save();
    if (!compute()) return;
    if (cur === LIVE_SLIDE) {
      const live = stageEl && stageEl.querySelector('#live');
      if (live) live.innerHTML = liveHtml();
      notify();
      return;
    }
    sub = Math.min(sub, SLIDES[cur].steps() - 1);
    render();
  }, 120);
}

function init() {
  if (inited) return;
  inited = true;
  let saved = null;
  try { saved = JSON.parse(localStorage.getItem('lr1deck')); } catch (e) {}
  if (saved && saved.g) gSrc = saved.g;
  if (saved && saved.w !== undefined) wSrc = saved.w;
  if (saved && Array.isArray(saved.names)) names = saved.names.slice(0, 4).concat(['', '', '', '']).slice(0, 4);
  if (!compute()) {
    gSrc = PRESETS[0][1]; wSrc = PRESETS[0][2];
    compute();
  }
  const h = /^#slide-(\d+)$/.exec(location.hash);
  cur = h ? Math.max(0, Math.min(SLIDES.length - 1, +h[1] - 1)) : 0;
  sub = 0;
}

function mount({ stage, editor, park }) {
  init();
  stageEl = stage; editorEl = editor; parkEl = park;
  placeEditor();
  go(cur, sub, false);
}

function setDrawerSlot(el) {
  drawerSlotEl = el || null;
  placeEditor();
}

function loadPreset(i) {
  init();
  const p = PRESETS[i];
  if (!p) return snapshot();
  gSrc = p[1]; wSrc = p[2];
  save();
  compute();
  if (cur === LIVE_SLIDE) {
    const live = stageEl && stageEl.querySelector('#live');
    if (live) live.innerHTML = liveHtml();
    notify();
  } else {
    sub = Math.min(sub, SLIDES[cur].steps() - 1);
    render();
  }
  return snapshot();
}

function subscribe(fn) {
  listeners.add(fn);
  fn(snapshot());
  return () => listeners.delete(fn);
}

function getInput() {
  init();
  return { g: gSrc, w: wSrc };
}

const SLIDE_COUNT = SLIDES.length;
const LIVE_SLIDE = SLIDES.findIndex(x => x.live);   /* the "Live input" slide hosts the editor */

export {
  mount, render, go, next, prev, showAll, setInput, setDrawerSlot,
  loadPreset, subscribe, getInput, PRESETS, SLIDES, SLIDE_COUNT, LIVE_SLIDE
};
