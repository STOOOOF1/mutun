{
const $=i=>document.getElementById(i), all=(s,r=document)=>[...r.querySelectorAll(s)];
const ic=(n,f)=>`<svg class="i${f?' flip':''}"><use href="#i-${n}"/></svg>`;
const ar=n=>Number(n).toLocaleString('ar-SA-u-nu-arab',{useGrouping:false});
const ls={get(k,d){try{const v=localStorage.getItem('shs:'+k);return v==null?d:JSON.parse(v)}catch{return d}},set(k,v){try{localStorage.setItem('shs:'+k,JSON.stringify(v))}catch{}}};
const TITLE='شرح السنة',bk0={id:'sunnah',title:TITLE,author:'المزني',pages:22,fixed:true};let bk=bk0;
const esc=s=>s.replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));

/* ---------- رسائل قصيرة ---------- */
let tt;
function toast(msg,label,fn){
  const t=$('toast');t.textContent='';t.append(msg);
  if(label){const b=document.createElement('button');b.textContent=label;b.onclick=()=>{t.hidden=true;fn()};t.append(b)}
  t.hidden=false;clearTimeout(tt);tt=setTimeout(()=>t.hidden=true,label?7000:3000);
}

/* ---------- القوائم المنبثقة ---------- */
let opener=null;
function pop(id,btn,after){
  const p=$(id);
  if(p.matches(':popover-open')){p.hidePopover();return}
  opener=btn;p.showPopover();
  const r=btn.getBoundingClientRect(),w=p.offsetWidth,h=p.offsetHeight;
  p.style.left=Math.max(8,Math.min(innerWidth-w-8,r.right-w))+'px';
  p.style.top=(r.bottom+h+12>innerHeight&&r.top>h+12?r.top-h-4:Math.min(r.bottom+4,innerHeight-h-8))+'px';
  after?.();
}
const shut=()=>all('[popover]').forEach(p=>p.matches(':popover-open')&&p.hidePopover());
const keep=e=>{if(!e.target.closest('input,select'))e.preventDefault()};   // يبقي التحديد داخل المحرر
all('[popover]').forEach(p=>p.addEventListener('mousedown',keep));

/* ---------- طريقة العرض وملء الشاشة ---------- */
const main=$('main');
const modes=['read','both','edit'];
function setMode(m){
  const a=anchor();
  main.dataset.m=m;ls.set('mode',m);
  all('[data-mode]').forEach(b=>b.setAttribute('aria-pressed',b.dataset.mode===m));
  all('[data-full]').forEach(b=>{const on=m===b.dataset.full,l=on?'إنهاء ملء الشاشة':'ملء الشاشة';b.innerHTML=ic(on?'minimize-2':'maximize-2');b.title=l;b.setAttribute('aria-label',l);b.setAttribute('aria-pressed',on)});
  if(m!=='edit')toAnchor(a);
}
const leaveFs=()=>{if(document.fullscreenElement)document.exitFullscreen().catch(()=>{})};
all('[data-mode]').forEach(b=>b.onclick=()=>setMode(b.dataset.mode));
all('[data-full]').forEach(b=>b.onclick=()=>{
  if(main.dataset.m===b.dataset.full){leaveFs();setMode('both')}
  else{setMode(b.dataset.full);try{document.documentElement.requestFullscreen?.()?.catch(()=>{})}catch{}}
});
document.addEventListener('fullscreenchange',()=>{if(!document.fullscreenElement&&main.dataset.m!=='both')setMode('both')});

const dv=$('div'),col=()=>getComputedStyle(dv).cursor==='row-resize';
let sp=ls.get('split',{h:50,v:42});
function split(v){const c=col();sp[c?'v':'h']=v=Math.max(20,Math.min(80,v));main.style.setProperty(c?'--splitv':'--split',v);dv.setAttribute('aria-valuenow',Math.round(v))}
main.style.setProperty('--split',sp.h);main.style.setProperty('--splitv',sp.v);
dv.onpointerdown=e=>{dv.setPointerCapture(e.pointerId);const a=anchor();
  dv.onpointermove=e=>{const r=main.getBoundingClientRect();split(col()?(e.clientY-r.top)/r.height*100:(r.right-e.clientX)/r.width*100)};
  dv.onpointerup=dv.onpointercancel=()=>{dv.onpointermove=null;ls.set('split',sp);toAnchor(a)}};
dv.onkeydown=e=>{const d={ArrowLeft:3,ArrowDown:3,ArrowRight:-3,ArrowUp:-3}[e.key];if(d){e.preventDefault();split(sp[col()?'v':'h']+d);ls.set('split',sp)}};
if(window.visualViewport){const f=()=>{const v=visualViewport;$('app').style.setProperty('--vh',v.scale===1&&v.height<innerHeight-80?v.height+'px':'100%')};visualViewport.addEventListener('resize',f)}

/* ---------- نص الكتاب ---------- */
const book=$('book'),src0=all('#book>h2,#book>p').map(b=>b.outerHTML);
let blocks=all('#book>h2,#book>p'),src=blocks.map(b=>b.innerHTML);
const TK=/[\u064B-\u0652\u0670]/g;
let opt=ls.get('read',{fs:20,tk:true});
function anchor(){if(!book.clientHeight)return ls.get('pos:'+bk.id,null);const t=book.getBoundingClientRect().top;
  const i=blocks.findIndex(b=>b.getBoundingClientRect().bottom>t+8);if(i<0||book.scrollTop<8)return null;
  const r=blocks[i].getBoundingClientRect();return{i,o:(t-r.top)/r.height}}
function toAnchor(a){if(!a||!blocks[a.i]||!book.clientHeight)return;const r=blocks[a.i].getBoundingClientRect();book.scrollTop+=r.top-book.getBoundingClientRect().top+a.o*r.height}
function drawBook(){
  const a=anchor();
  blocks.forEach((b,i)=>b.innerHTML=opt.tk?src[i]:src[i].replace(TK,''));
  book.style.setProperty('--fs',opt.fs+'px');$('fv').textContent=ar(opt.fs);$('tk').textContent=opt.tk?'إخفاء التشكيل':'إظهار التشكيل';
  hits=[];if(!$('find').hidden)search(false);
  toAnchor(a);
}
let heads=all('#book>h2');
const tocFill=()=>$('toc').innerHTML=heads.map((h,i)=>{let p='';for(let e=h;e&&!p;e=e.previousElementSibling){const s=all('.pn',e).pop();if(s)p=s.textContent}
  let t=h.textContent.replace(TK,'');if(bk.fixed&&t.startsWith('بسم الله'))t=i?'بداية الرسالة':'إسناد الرسالة';return`<option value="${h.id}">${h.className?'\u00a0\u00a0\u00a0':''}${esc(t)}${p?` (${p})`:''}</option>`}).join('')||'<option>لا يوجد فهرس</option>';
tocFill();
$('toc').onchange=e=>$(e.target.value)?.scrollIntoView();
let sc;
book.addEventListener('scroll',()=>{clearTimeout(sc);sc=setTimeout(()=>{
  if(!book.clientHeight)return;
  const t=book.getBoundingClientRect().top+60;let c=heads[0];for(const h of heads)if(h.getBoundingClientRect().top<=t)c=h;
  if(document.activeElement!==$('toc'))$('toc').value=c?.id;ls.set('pos:'+bk.id,anchor())},150)},{passive:true});
$('baa').onclick=e=>pop('p-aa',e.currentTarget);
$('fm').onclick=()=>{opt.fs=Math.max(14,opt.fs-2);ls.set('read',opt);drawBook()};
$('fp').onclick=()=>{opt.fs=Math.min(38,opt.fs+2);ls.set('read',opt);drawBook()};
$('tk').onclick=()=>{opt.tk=!opt.tk;ls.set('read',opt);drawBook()};

/* البحث: يتجاهل التشكيل وفروق الهمزات والتاء المربوطة والألف المقصورة */
const same={'أ':'ا','إ':'ا','آ':'ا','ٱ':'ا','ى':'ي','ة':'ه','ؤ':'و','ئ':'ي'};
let hits=[],hi=0;
const norm=s=>{let o='',m=[];for(let i=0;i<s.length;i++){let c=s[i];if(/[\u064B-\u0652\u0670\u0640]/.test(c))continue;if(/\s/.test(c)){if(!o||o.endsWith(' '))continue;c=' '}o+=same[c]||c;m.push(i)}return{o,m}};
function clearHits(){all('mark',book).forEach(m=>{const p=m.parentNode;m.replaceWith(...m.childNodes);p.normalize()});hits=[]}
function search(go=true){
  clearHits();const q=norm($('q').value).o.trim();
  if(q.length<2){$('qn').textContent='';return}
  for(const b of blocks){
    const ns=[];const w=document.createTreeWalker(b,NodeFilter.SHOW_TEXT);let s='',n;
    while(n=w.nextNode()){if(n.parentNode.className==='pn')continue;ns.push([n,s.length]);s+=n.data}
    const{o,m}=norm(s);let i=-1;const found=[];
    while((i=o.indexOf(q,i+1))>=0){let e=m[i+q.length-1]+1;while(e<s.length&&/[\u064B-\u0652\u0670]/.test(s[e]))e++;found.push([m[i],e]);i+=q.length-1}
    const made=[];
    for(const[x,y]of found.reverse()){const ms=[];
      for(const[t,at]of[...ns].reverse()){const a=Math.max(0,x-at),z=Math.min(t.length,y-at);if(a>=z)continue;const r=document.createRange();r.setStart(t,a);r.setEnd(t,z);const k=document.createElement('mark');r.surroundContents(k);ms.unshift(k)}
      made.unshift(ms)}
    hits.push(...made);if(hits.length>=1000)break}
  hi=0;show(go);
}
function show(go=true){hits.flat().forEach(m=>m.classList.remove('on'));const h=hits[hi];
  $('qn').textContent=hits.length?`${ar(hi+1)} من ${ar(hits.length)}`:'لا نتائج';if(!h)return;h.forEach(m=>m.classList.add('on'));
  if(go){const r=h[0].getBoundingClientRect(),b=book.getBoundingClientRect();book.scrollTop+=r.top-b.top-b.height/3}}
const step=d=>{if(hits.length){hi=(hi+d+hits.length)%hits.length;show()}};
const closeFind=()=>{$('find').hidden=true;$('bfind').setAttribute('aria-pressed',false);clearHits()};
$('bfind').onclick=()=>{if(!$('find').hidden)return closeFind();$('find').hidden=false;$('bfind').setAttribute('aria-pressed',true);$('q').focus();search()};
let sq;$('q').oninput=()=>{clearTimeout(sq);if(blocks.length>400)sq=setTimeout(search,350);else search()};$('q').onkeydown=e=>{if(e.key==='Enter')step(e.shiftKey?-1:1);if(e.key==='Escape')closeFind()};
$('qp').onclick=()=>step(-1);$('qx').onclick=()=>step(1);$('qc').onclick=closeFind;

/* تحديد مقطع ونقله مع رقم الصفحة */
let picked=null;
function readPick(){
  const s=getSelection();if(!s.rangeCount||s.isCollapsed)return null;const r=s.getRangeAt(0);
  if(!book.contains(r.commonAncestorContainer))return null;
  let a=null,z=null;
  for(const p of all('.pn',book)){const g=document.createRange();g.selectNode(p);
    if(g.compareBoundaryPoints(Range.START_TO_START,r)<=0)a=p;
    if(g.compareBoundaryPoints(Range.END_TO_START,r)<0)z=p}
  const f=r.cloneContents();all('.pn',f).forEach(e=>e.remove());
  const el=all('h2,p',f);const ps=(el.length?el:[f]).map(e=>e.textContent.replace(/\s+/g,' ').trim()).filter(Boolean);
  if(!ps.length)return null;a=a||book.querySelector('.pn');z=z||a;const o=e=>({v:+e.dataset.v||0,p:+e.dataset.p});
  let w='';if(a){const x=o(a),y=o(z);w=lab(x)+(y.v===x.v?(y.p>x.p?'–'+ar(y.p):''):` – ${lab(y)}`)}
  return{ps,ref:[bk.author,bk.title,w].filter(Boolean).join('، ')};
}
document.addEventListener('selectionchange',()=>{const p=readPick();if(p)picked=p;$('pick').hidden=!p});
$('pick').addEventListener('mousedown',e=>e.preventDefault());
$('cite').onclick=async()=>{const p=readPick()||picked;if(!p)return;try{await navigator.clipboard.writeText(p.ps.join('\n')+`\n(${p.ref})`);toast('نُسخ المقطع مع العزو')}catch{toast('تعذّر النسخ، انسخ النص يدويًا')}};
$('move').onclick=()=>{const p=readPick()||picked;if(!p||!ready)return;
  const txt=t=>({type:'paragraph',content:[{type:'text',text:t}]});
  const nodes=[{type:'blockquote',content:[...p.ps.map(txt),{type:'paragraph',content:[{type:'text',text:`(${p.ref})`,marks:[{type:'textStyle',attrs:{fontSize:'14px'}}]}]}]},{type:'paragraph'}];
  const st=ed.state,empty=ed.isEmpty;let at=st.doc.content.size;
  if(!empty){const f=st.selection.$to;if(f.depth>0)at=f.after(1)}
  ed.commands.insertContentAt(empty?{from:0,to:at}:at,nodes);
  ed.commands.setTextSelection(Math.min((empty?0:at)+nodes[0].content.reduce((s,n)=>s+n.content[0].text.length+2,2)+1,ed.state.doc.content.size));
  getSelection().removeAllRanges();$('pick').hidden=true;
  if(main.dataset.m==='read')toast('نُقل المقطع إلى المحرر','عرض المحرر',()=>setMode('both'));
  else{toast('نُقل المقطع مع رقم الصفحة');ed.commands.scrollIntoView()}
};

/* ---------- المحرر ---------- */
const T=TT;
const Block=T.Extension.create({name:'block',addGlobalAttributes(){return[{types:['paragraph','heading'],attributes:{
  dir:{default:null,parseHTML:e=>e.getAttribute('dir'),renderHTML:a=>a.dir?{dir:a.dir}:{}},
  indent:{default:0,parseHTML:e=>Math.min(8,+e.dataset.indent||0),renderHTML:a=>a.indent?{'data-indent':a.indent,style:`margin-inline-start:${a.indent*2}em`}:{}}}}]}});
let ready=false,loading=false,dl=null;
const ed=new T.Editor({element:$('ed'),editable:false,extensions:[
  T.StarterKit.configure({heading:{levels:[1,2,3,4]},link:{openOnClick:false,protocols:['http','https','mailto'],defaultProtocol:'https'}}),
  T.TextStyle,T.Color,T.FontSize,T.Highlight.configure({multicolor:true}),T.Subscript,T.Superscript,
  T.TextAlign.configure({types:['heading','paragraph'],alignments:['right','left','center','justify']}),
  T.TableKit.configure({table:{resizable:false}}),T.TaskList,T.TaskItem.configure({nested:true}),Block,
  T.Placeholder.configure({placeholder:'اكتب هنا، أو حدّد مقطعًا من النص وانقله'})],
  editorProps:{attributes:{dir:'rtl','aria-label':'نص الملف'}},
  onUpdate:()=>{if(!loading)edited();count()},onTransaction:()=>{cancelAnimationFrame(raf);raf=requestAnimationFrame(sync)}});
var raf;
const c=()=>ed.chain().focus();
const inLi=()=>ed.isActive('taskItem')?'taskItem':ed.isActive('listItem')?'listItem':null;
const each=(f)=>c().command(({tr,state})=>{const{from,to}=state.selection;state.doc.nodesBetween(from,to,(n,p)=>{if(['paragraph','heading'].includes(n.type.name))tr.setNodeMarkup(p,null,{...n.attrs,...f(n.attrs)})});return true}).run();
const al=(a,l)=>['align-'+a,l,()=>c().setTextAlign(a).run(),()=>ed.isActive({textAlign:a})];
const TOOLS=[
  ['undo-2','تراجع (Ctrl+Z)',()=>c().undo().run(),null,()=>ed.can().undo(),1],['redo-2','إعادة (Ctrl+Y)',()=>c().redo().run(),null,()=>ed.can().redo(),1],0,
  'blk','fsz',0,
  ['bold','عريض (Ctrl+B)',()=>c().toggleBold().run(),()=>ed.isActive('bold')],['italic','مائل (Ctrl+I)',()=>c().toggleItalic().run(),()=>ed.isActive('italic')],
  ['underline','تسطير (Ctrl+U)',()=>c().toggleUnderline().run(),()=>ed.isActive('underline')],['strikethrough','يتوسطه خط',()=>c().toggleStrike().run(),()=>ed.isActive('strike')],
  ['baseline','لون النص',b=>pop('p-col',b),()=>!!ed.getAttributes('textStyle').color],['highlighter','تظليل',b=>pop('p-hl',b),()=>ed.isActive('highlight')],
  ['superscript','نص مرتفع',()=>c().unsetSubscript().toggleSuperscript().run(),()=>ed.isActive('superscript')],['subscript','نص منخفض',()=>c().unsetSuperscript().toggleSubscript().run(),()=>ed.isActive('subscript')],
  ['remove-formatting','مسح التنسيق',()=>{each(()=>({textAlign:null,indent:0,dir:null}));c().unsetAllMarks().run()}],0,
  al('right','محاذاة لليمين'),al('center','توسيط'),al('left','محاذاة لليسار'),al('justify','ضبط من الجانبين'),0,
  ['list','قائمة نقطية',()=>c().toggleBulletList().run(),()=>ed.isActive('bulletList'),null,1],['list-ordered','قائمة مرقمة',()=>c().toggleOrderedList().run(),()=>ed.isActive('orderedList'),null,1],['list-checks','قائمة مهام',()=>c().toggleTaskList().run(),()=>ed.isActive('taskList'),null,1],
  ['indent-increase','زيادة المسافة البادئة',()=>{const l=inLi();l?c().sinkListItem(l).run():each(a=>({indent:Math.min(8,(a.indent||0)+1)}))},null,null,1],['indent-decrease','إنقاص المسافة البادئة',()=>{const l=inLi();l?c().liftListItem(l).run():each(a=>({indent:Math.max(0,(a.indent||0)-1)}))},null,null,1],0,
  ['pilcrow-left','اتجاه من اليمين لليسار',()=>each(()=>({dir:'rtl'})),()=>ed.isActive({dir:'rtl'})],['pilcrow-right','اتجاه من اليسار لليمين',()=>each(()=>({dir:'ltr'})),()=>ed.isActive({dir:'ltr'})],0,
  ['quote','اقتباس',()=>c().toggleBlockquote().run(),()=>ed.isActive('blockquote'),null,1],['link','رابط',b=>pop('p-link',b,()=>{$('lu').value=ed.getAttributes('link').href||'';$('lx').hidden=!ed.isActive('link');$('lu').focus()}),()=>ed.isActive('link')],
  ['table','جدول',b=>{tabMenu();pop('p-tab',b)},()=>ed.isActive('table')],['minus','خط فاصل',()=>c().setHorizontalRule().run()],['code','نص برمجي',()=>c().toggleCodeBlock().run(),()=>ed.isActive('codeBlock')]];
const tb=$('tools');
for(const t of TOOLS){
  if(!t){tb.append(document.createElement('i'));continue}
  if(t==='blk'){tb.insertAdjacentHTML('beforeend','<select class="sel" id="blk" aria-label="نوع الفقرة"><option value="0">نص عادي</option><option value="1">عنوان ١</option><option value="2">عنوان ٢</option><option value="3">عنوان ٣</option><option value="4">عنوان ٤</option></select>');continue}
  if(t==='fsz'){tb.insertAdjacentHTML('beforeend','<select class="sel" id="fsz" aria-label="حجم الخط"><option value="">حجم</option>'+[12,14,16,18,20,22,24,28,32,40].map(n=>`<option value="${n}px">${ar(n)}</option>`).join('')+'</select>');continue}
  const b=document.createElement('button');b.className='ib';b.title=t[1];b.setAttribute('aria-label',t[1]);b.innerHTML=ic(t[0],t[5]);b.onclick=()=>ready&&t[2](b);t.b=b;tb.append(b);
}
tb.addEventListener('mousedown',keep);
$('blk').onchange=e=>{const v=+e.target.value;v?c().setHeading({level:v}).run():c().setParagraph().run()};
$('fsz').onchange=e=>e.target.value?c().setFontSize(e.target.value).run():c().unsetFontSize().run();
function sync(){
  for(const t of TOOLS)if(t.b){if(t[3])t.b.setAttribute('aria-pressed',!!t[3]());if(t[4])t.b.disabled=!t[4]()}
  $('blk').value=ed.isActive('heading')?ed.getAttributes('heading').level:0;$('fsz').value=ed.getAttributes('textStyle').fontSize||'';
}
const COL=[['أخضر','#1b8354'],['أحمر','#d92d20'],['أزرق','#1570ef'],['بنفسجي','#80519f'],['برتقالي','#dc6803'],['ذهبي','#b87b02'],['سماوي','#2e90fa'],['وردي','#c11574'],['رمادي','#6c737f'],['بني','#93370d']];
const HL=[['أصفر','#fae996'],['أخضر','#b8eacb'],['أزرق','#b2ddff'],['أحمر','#fecdca'],['بنفسجي','#e1cce8']];
const pal=(id,list,set,un,no)=>{for(const[n,h]of list){const b=document.createElement('button');b.style.background=h;b.title=n;b.setAttribute('aria-label',n);b.onclick=()=>{set(h);shut()};$(id).append(b)}
  const b=document.createElement('button');b.className='no';b.textContent=no;b.onclick=()=>{un();shut()};$(id).append(b)};
pal('p-col',COL,h=>c().setColor(h).run(),()=>c().unsetColor().run(),'اللون الأصلي');
pal('p-hl',HL,h=>c().setHighlight({color:h}).run(),()=>c().unsetHighlight().run(),'بدون تظليل');
$('lf').onsubmit=e=>{e.preventDefault();let u=$('lu').value.trim();shut();if(!u)return;if(!/^(https?:|mailto:)/i.test(u))u='https://'+u;
  if(ed.state.selection.empty&&!ed.isActive('link'))c().insertContent({type:'text',text:u,marks:[{type:'link',attrs:{href:u}}]}).run();else c().extendMarkRange('link').setLink({href:u}).run()};
$('lx').onclick=()=>{shut();c().extendMarkRange('link').unsetLink().run()};
function tabMenu(){const on=ed.isActive('table');
  const m=on?[['إضافة صف أسفل','addRowAfter'],['إضافة صف أعلى','addRowBefore'],['إضافة عمود بعده','addColumnAfter'],['إضافة عمود قبله','addColumnBefore'],['حذف الصف','deleteRow'],['حذف العمود','deleteColumn'],['دمج الخلايا أو تقسيمها','mergeOrSplit'],['حذف الجدول','deleteTable']]:[['جدول ٢×٢',2,2],['جدول ٣×٣',3,3],['جدول ٥×٤',5,4]];
  $('p-tab').textContent='';for(const[l,f,k]of m){const b=document.createElement('button');b.textContent=l;b.onclick=()=>{shut();on?c()[f]().run():c().insertTable({rows:f,cols:k,withHeaderRow:true}).run()};$('p-tab').append(b)}}
$('sheet').addEventListener('mousedown',e=>{if(ready&&(e.target===$('sheet')||e.target===$('ed'))){e.preventDefault();ed.commands.focus('end')}});
const count=()=>{const n=(ed.getText().match(/[\p{L}\p{N}][\p{L}\p{N}\p{M}]*/gu)||[]).length;$('wc').textContent=n?`عدد الكلمات: ${ar(n)}`:''};

/* ---------- الحفظ: في الجهاز فورًا، ثم الرفع إلى قاعدة البيانات عند توفر الإنترنت ----------
   كل ملف له سجل مستقل في localStorage وفي IndexedDB معًا.
   dirty: فيه تعديل لم يُرفع. base: آخر نسخة عُرف أنها في قاعدة البيانات. sent: آخر نسخة أُرسلت. */
let notes=new Map(),cur=null,db=null,uid=null,state='load',busy=false,timer,dead={},synced=false,sub=false,joining=null,asked=false,noDb=false;
const owner=()=>uid||ls.get('uid','local'),sents=new Set(),fresh=new Set();
const idb=new Promise(y=>{try{const r=indexedDB.open('shs',1);r.onupgradeneeded=()=>r.result.createObjectStore('n');r.onsuccess=()=>y(r.result);r.onerror=()=>y(null)}catch{y(null)}});
const tx=async(m,f)=>{const d=await idb;if(!d)return null;return new Promise(y=>{try{const t=d.transaction('n',m),q=f(t.objectStore('n'));t.oncomplete=()=>y(q?.result??true);t.onerror=t.onabort=()=>y(null)}catch{y(null)}})};
let lost=false;
function put(n){const k=`n:${owner()}:${n.id}`,v={...n};let a=true;try{localStorage.setItem('shs:'+k,JSON.stringify(v))}catch{a=false;try{localStorage.removeItem('shs:'+k)}catch{}}
  tx('readwrite',s=>s.put(v,k)).then(b=>{const l=!a&&!b;if(l!==lost){lost=l;status()}})}
function drop(id,o=owner()){const k=`n:${o}:${id}`;try{localStorage.removeItem('shs:'+k)}catch{}tx('readwrite',s=>s.delete(k))}
async function stored(o){
  const m=new Map(),pre=`n:${o}:`,take=n=>{if(n?.id&&typeof n.body==='string'&&!((m.get(n.id)?.updated||0)>n.updated))m.set(n.id,{...n})};
  for(const n of(await tx('readonly',s=>s.getAll(IDBKeyRange.bound(pre,pre+'\uffff'))))||[])take(n);
  try{for(let i=0;i<localStorage.length;i++){const k=localStorage.key(i);if(k.startsWith('shs:'+pre))take(ls.get(k.slice(4)))}}catch{}
  const old=ls.get('notes:'+o,[]);if(old.length){old.forEach(take);old.forEach(n=>ls.set(pre+n.id,m.get(n.id)));try{localStorage.removeItem('shs:notes:'+o)}catch{}}
  return m;
}
const saveDead=()=>ls.set('dead:'+owner(),dead);
const off=()=>navigator.onLine===false;
const say=(t,bad)=>{$('st').textContent=t;$('st').className=bad?'bad':''};
function status(){
  const n=[...notes.values()].filter(n=>n.dirty).length;
  if(lost)say('ذاكرة الجهاز ممتلئة، صدّر نسخة احتياطية الآن',1);
  else if(!ready)say('جارٍ التحميل…');
  else if(state==='big')say('الملف محفوظ في الجهاز، لكنه أكبر من حد الرفع، فقسّمه',1);
  else if(noDb&&!off())say('محفوظ في هذا الجهاز فقط');
  else if(n)say(off()||state==='err'||!synced?`محفوظ في الجهاز، ويُرفع عند الاتصال${n>1?` (${ar(n)} ملفات)`:''}`:'محفوظ في الجهاز، وجارٍ الرفع…');
  else say(off()?'دون إنترنت، وما تكتبه يُحفظ في الجهاز':synced?'محفوظ ومرفوع':'محفوظ في الجهاز');
}
const newId=()=>'n'+Date.now().toString(36)+Math.random().toString(36).slice(2,8);
const blank=()=>({id:newId(),title:'',body:'',updated:0,blank:true});
const sorted=()=>[...notes.values()].sort((a,b)=>b.updated-a.updated);
function list(){const s=$('notes'),l=sorted();if(cur&&!notes.has(cur.id))l.unshift(cur);s.textContent='';for(const n of l)s.add(new Option((n.title||(n.blank?'ملف جديد':'بلا عنوان'))+(n.dirty&&(off()||state==='err')?' (لم يُرفع بعد)':''),n.id,false,n===cur))}
function open(n){cur=n;if(!n.blank)ls.set('cur',n.id);
  $('title').value=n.title;
  let d=null;try{d=n.body?JSON.parse(n.body):null}catch{}
  loading=true;try{ed.commands.setContent(d,{emitUpdate:false,errorOnInvalidContent:false})}catch{ed.commands.setContent(null,{emitUpdate:false})}loading=false;
  list();count();$('del').disabled=!!n.blank}
function start(){ready=true;if(!ed.isEditable)ed.setEditable(true,false);$('title').disabled=false;
  if(!cur){const id=ls.get('cur','');open(notes.get(id)||sorted()[0]||blank())}status();sync()}
const later=ms=>{clearTimeout(timer);timer=setTimeout(flush,ms)};
let kept=false;
function edited(){if(!cur||!ready)return;
  cur.title=$('title').value.trim();cur.body=JSON.stringify(ed.getJSON());cur.updated=Math.max(Date.now(),cur.updated+1);cur.dirty=true;
  if(cur.blank){delete cur.blank;$('del').disabled=false;ls.set('cur',cur.id)}
  if(!kept){kept=true;navigator.storage?.persist?.().catch(()=>{})}
  notes.set(cur.id,cur);put(cur);list();if(state==='big')state='ok';status();later(900)}
$('title').disabled=true;$('title').oninput=edited;$('title').onkeydown=e=>{if(e.key==='Enter'){e.preventDefault();ed.commands.focus('start')}};

/* عُدّل الملف هنا وفي جهاز آخر قبل المزامنة: تبقى النسختان */
function both(n,v){
  const id=n.id;notes.delete(id);drop(id);
  const r={id,title:String(v.title||''),body:v.body,updated:+v.updated||0,base:+v.updated||0};notes.set(id,r);put(r);
  n.id=newId();n.title=((n.title||'بلا عنوان')+' (نسخة هذا الجهاز)');delete n.base;delete n.sent;n.dirty=true;n.updated=Date.now();notes.set(n.id,n);put(n);
  if(n===cur){$('title').value=n.title;ls.set('cur',n.id)}
  list();toast('عُدّل هذا الملف في جهاز آخر أيضًا، فحُفظت النسختان');
}
const mine=(n,v)=>{const u=+v.updated||0;return u===n.updated||u===n.base||u===n.sent||sents.has(n.id+u)};
const same2=(n,v)=>n.body===v.body&&n.title===String(v.title||'');
const wait=(p,ms=15000)=>{let t;return Promise.race([p,new Promise((_,x)=>t=setTimeout(()=>x({code:'timeout'}),ms))]).finally(()=>clearTimeout(t))};
async function flush(){
  if(!db||!uid||busy||!synced||off()){status();return}
  busy=true;const at=uid,box=db.collection('data/users/'+uid);let retry=0;
  try{
    for(const[id,t]of Object.entries(dead)){if(Date.now()-t<7000){retry=3000;continue}await wait(box.doc(id).delete());dead[id]=1}
    for(const n of [...notes.values()])if(n.dirty){
      if(!fresh.has(n.id)){const s=await wait(box.doc(n.id).get());if(s.metadata?.fromCache)throw{code:'cache'};
        const v=s.exists?s.data():null;if(v&&typeof v.body==='string'&&!mine(n,v)&&!same2(n,v))both(n,v);fresh.add(n.id)}
      const id=n.id,u=n.updated;n.sent=u;sents.add(id+u);put(n);
      try{await wait(box.doc(id).set({title:n.title,body:n.body,updated:u}))}
      catch(e){if(e?.code==='invalid_argument'&&new Blob([n.body]).size>240000){state='big';continue}throw e}
      if(uid!==at||n.id!==id)continue;
      n.base=u;n.ack=Date.now();if(n.updated===u)delete n.dirty;if(notes.has(id))put(n)}
    if(state!=='big')state='ok';
    if([...notes.values()].some(n=>n.dirty)&&state!=='big')retry=600;
  }catch(e){state='err';fresh.clear();retry=e?.code==='quota_exceeded'?60000:8000}
  busy=false;saveDead();list();status();if(retry)later(retry);
}
function remote(s){
  const seen=new Set(),sure=!s.metadata.fromCache;let push=false,redo=false;
  for(const d of s.docs){const v=d.data();if(!v||typeof v.body!=='string')continue;seen.add(d.id);if(dead[d.id])continue;
    const n=notes.get(d.id),u=+v.updated||0;
    if(!n){const r={id:d.id,title:String(v.title||''),body:v.body,updated:u,base:u};notes.set(d.id,r);put(r);continue}
    if(n.dirty){if(sure&&!mine(n,v)){if(same2(n,v)){n.base=u}else both(n,v)}continue}
    if(u>n.updated){Object.assign(n,{title:String(v.title||''),body:v.body,updated:u,base:u});put(n);if(n===cur)redo=true}
    else if(sure&&u<n.updated&&!d.metadata?.hasPendingWrites&&Date.now()-(n.ack||0)>10000){n.dirty=true;push=true}}
  if(sure){
    for(const n of [...notes.values()])if(!seen.has(n.id)&&!n.dirty&&!(Date.now()-(n.ack||0)<10000)){notes.delete(n.id);drop(n.id);if(n===cur)cur=null}
    for(const id in dead)if(!seen.has(id)&&dead[id]===1)delete dead[id];saveDead();
    synced=true;noDb=false;if(state!=='big')state='ok'}
  if(redo)open(cur);
  if(synced||ready){if(cur?.blank&&notes.size&&!$('title').value&&ed.isEmpty&&!asked)cur=null;start();list()}
  if(sure)later(push?50:0);
}
$('notes').onchange=e=>{const n=notes.get(e.target.value);if(n)open(n)};
$('add').onclick=()=>{if(!ready)return;asked=true;open(blank());$('title').focus()};
$('del').onclick=()=>{const n=cur;if(!n||n.blank)return;
  notes.delete(n.id);drop(n.id);dead[n.id]=Date.now();saveDead();cur=null;open(sorted()[0]||blank());status();later(7200);
  toast('حُذف الملف','تراجع',()=>{delete dead[n.id];saveDead();n.dirty=true;n.updated=Date.now();notes.set(n.id,n);put(n);open(n);status();later(0)})};

/* ---------- صيغة الكتب ----------
   ترويسة title وauthor وsource بين سطري ---، ثم: [ص 12] أو [ج 2 ص 12] لبداية الصفحة، و## و### للعناوين،
   و﴿ ﴾ للآيات، و«صدر *** عجز» للأبيات، و[^1] للحاشية، و[غير واضح] لما تعذرت قراءته. */
const MAXP=1000,MAXB=4e6,LIM={text:20,scan:10};
const lat=s=>s.replace(/[٠-٩]/g,d=>'٠١٢٣٤٥٦٧٨٩'.indexOf(d)).replace(/[۰-۹]/g,d=>'۰۱۲۳۴۵۶۷۸۹'.indexOf(d));
const PG=/\[\s*(?:ج\s*([\d٠-٩۰-۹]+)\s*[،,\/]?\s*)?ص\s*([\d٠-٩۰-۹]+)\s*\]/g;
const pgs=t=>[...t.matchAll(PG)].map(m=>({v:m[1]?+lat(m[1]):0,p:+lat(m[2])}));
const lab=(x)=>(x.v?`ج ${ar(x.v)} `:'')+`ص ${ar(x.p)}`;
function parse(raw){
  let L=raw.replace(/^\uFEFF/,'').replace(/\r\n?/g,'\n').replace(/[\u200e\u200f\u202a-\u202e\u2066-\u2069]/g,'').split('\n').map(s=>s.trim());
  const meta={},out=[];let cut=0,buf=[],skip=false;
  const key={title:'title',author:'author',source:'source','العنوان':'title','المؤلف':'author','المصدر':'source'};
  const mark=s=>/^#{1,6}\s/.test(s)||(PG.lastIndex=0,PG.test(s))&&/^\[/.test(s);
  const fm=i=>{if(!/^-{3,}$/.test(L[i]))return 0;let j=i+1,k=0;for(;j<L.length&&j<i+15;j++){if(/^-{3,}$/.test(L[j]))return k?j:0;const m=L[j].match(/^([^:：]{1,20})\s*[:：]\s*(.*)$/);if(m)k++;else if(L[j])return 0}return 0};
  L=L.filter(s=>!/^(```|~~~)/.test(s));
  skip=L.some((s,i)=>mark(s)||fm(i));
  const end=()=>{if(buf.length){out.push({k:'p',t:buf.join(' ').replace(/\s+/g,' ')});buf=[]}};
  for(let i=0;i<L.length;i++){let s=L[i];const f=fm(i);
    if(f){end();for(let j=i+1;j<f;j++){const m=L[j].match(/^([^:：]+?)\s*[:：]\s*(.*)$/),k=m&&key[m[1].toLowerCase()];if(k&&!meta[k])meta[k]=m[2].replace(/^["'«]|["'»]$/g,'').trim().slice(0,200)}i=f;skip=false;continue}
    if(/^\[?\s*نهاية الجزء\s*\]?$/.test(s)){end();skip=true;continue}
    if(skip){if(mark(s))skip=false;else{if(s)cut++;continue}}
    if(!s||/^([-*_])\1{2,}$/.test(s)){end();continue}
    s=s.replace(/\*\*(?=\S)([^*]+)\*\*/g,'$1').replace(/__(?=\S)([^_]+)__/g,'$1');
    let m;
    if(m=s.match(/^(#{1,6})\s+(.*)$/)){end();const n=pgs(m[2]);PG.lastIndex=0;const t=m[2].replace(PG,'').trim();if(n.length)out.push({k:'g',t:n.map(x=>`[${x.v?`ج ${x.v} `:''}ص ${x.p}]`).join(' ')});if(t)out.push(m[1].length===1&&!out.some(b=>b.k!=='g')&&meta.title&&norm(t).o===norm(meta.title).o?{k:'x'}:{k:m[1].length>2?'h3':'h2',t});continue}
    PG.lastIndex=0;if(!s.replace(PG,'').trim()){end();out.push({k:'g',t:s});continue}
    if(/^\[\^[^\]]+\]:/.test(s)){end();out.push({k:'f',t:s});continue}
    if(/\S\s+\*{3}\s+\S/.test(s)){end();out.push({k:'v',t:s});continue}
    buf.push(s)}
  end();
  const b=[];for(const x of out)if(x.k!=='x'){const p=b.at(-1);if(p?.k==='g'&&!/^h|^g/.test(x.k)){b.pop();b.push({k:x.k,t:p.t+' '+x.t})}else b.push(x)}
  return{...meta,b,cut};
}
const toText=b=>b.map(x=>(x.k==='h2'?'## ':x.k==='h3'?'### ':'')+x.t).join('\n\n');
function html(x,i){
  const inl=t=>esc(t).replace(PG,(_,v,p)=>{const o={v:v?+lat(v):0,p:+lat(p)};return`<span class="pn" data-p="${o.p}"${o.v?` data-v="${o.v}"`:''}>${lab(o)}</span>`}).replace(/﴿[^﴾]*﴾/g,'<span class="q">$&</span>').replace(/\[\^([^\]]+)\]/g,(_,n)=>`<sup>(${/^\d+$/.test(n)?ar(n):n})</sup>`).replace(/\[غير واضح\]/g,'<span class="un">[غير واضح]</span>');
  if(x.k==='g')return`<p class="pm">${inl(x.t)}</p>`;if(x.k==='h2'||x.k==='h3')return`<h2 id="h${i}"${x.k==='h3'?' class="s"':''}>${inl(x.t)}</h2>`;
  if(x.k==='f')return`<p class="f">${inl(x.t.replace(/\]:\s*/,'] '))}</p>`;
  if(x.k==='v'){const[a,...z]=x.t.split(/\s+\*{3}\s+/);return`<p class="v"><span>${inl(a)}</span> <span>${inl(z.join(' '))}</span></p>`}
  return`<p>${inl(x.t)}</p>`}
function check(d){
  const t=toText(d.b),p=pgs(t),bytes=new Blob([t]).size,e=[],w=[],n=(t.replace(PG,'').match(/[\p{L}\p{N}][\p{L}\p{N}\p{M}]*/gu)||[]).length;
  if(n<5)e.push('لم أجد نصًا في هذا الملف.');
  if(p.length>MAXP)e.push(`فيه ${ar(p.length)} صفحة، والحد ${ar(MAXP)}. قسّمه إلى مجلدات، وارفع كل مجلد كتابًا.`);else if(bytes>MAXB)e.push('حجم النص أكبر من ٤ ميجابايت. قسّمه إلى مجلدات.');
  if(!p.length)w.push('لا توجد أرقام صفحات، فسيكون العزو باسم الكتاب فقط.');
  const miss=[],dup=new Set(),seen=new Set();let back=0;p.forEach((x,i)=>{const k=x.v+'/'+x.p;if(seen.has(k))dup.add(lab(x));seen.add(k);const q=p[i-1];if(q&&q.v===x.v){if(x.p<q.p)back++;for(let j=q.p+1;j<x.p&&miss.length<200;j++)miss.push(j)}});
  const some=a=>a.slice(0,8).join('، ')+(a.length>8?` و${ar(a.length-8)} غيرها`:'');
  if(miss.length)w.push(`صفحات ناقصة: ${some(miss.map(ar))}.`);if(dup.size)w.push(`صفحات مكررة: ${some([...dup])}.`);if(back)w.push('ترتيب الصفحات غير متسلسل.');
  if(!d.b.some(x=>/^h/.test(x.k)))w.push('لا توجد عناوين، فسيكون الفهرس فارغًا.');
  const un=(t.match(/\[غير واضح\]/g)||[]).length;if(un)w.push(`مواضع غير واضحة: ${ar(un)}، راجعها على الأصل.`);
  if(d.cut)w.push(`حُذف كلام زائد من خارج نص الكتاب (${ar(d.cut)} من الأسطر).`);
  return{t,p,n,e,w,h:d.b.filter(x=>/^h/.test(x.k)).length};
}
/* EPUB: نص وعناوين وأرقام صفحات، دون الاستعانة بنموذج */
async function epub(file){
  if(file.size>5e7)throw'ملف EPUB أكبر من ٥٠ ميجابايت.';
  if(!window.fflate)await load('fflate.js');
  let sum=0;const z=fflate.unzipSync(new Uint8Array(await file.arrayBuffer()),{filter:f=>/\.(x?html?|opf|xml|ncx)$/i.test(f.name)&&(sum+=f.originalSize)<4e7}),str=n=>{const u=z[n]||z[decodeURIComponent(n)];return u?new TextDecoder().decode(u):''};
  const X=(s,t='application/xml')=>new DOMParser().parseFromString(s,t),tag=(d,n)=>[...d.getElementsByTagNameNS('*',n)];
  const root=tag(X(str('META-INF/container.xml')),'rootfile')[0]?.getAttribute('full-path');if(!root||!z[root])throw'هذا ليس ملف EPUB سليمًا، أو أنه محمي.';
  const o=X(str(root)),dir=root.replace(/[^/]*$/,''),join=h=>{const a=(dir+h.split('#')[0]).split('/'),r=[];for(const x of a)x==='..'?r.pop():x!=='.'&&r.push(x);return r.join('/')};
  const items=Object.fromEntries(tag(o,'item').map(i=>[i.getAttribute('id'),i]));const one=n=>tag(o,n)[0]?.textContent.trim()||'';
  const doc=n=>{const s=str(n).replace(/<(script|style)[\s\S]*?<\/\1>/gi,'').replace(/<(title|script|span|div|a|i|b)\b([^<>]*)\/>/gi,'<$1$2></$1>');return X(s,'text/html')};
  const nav=Object.values(items).find(i=>/\bnav\b/.test(i.getAttribute('properties')||'')),toc=new Set();
  if(nav){const d=doc(join(nav.getAttribute('href')));const t=all('nav',d).find(n=>/toc/.test(n.getAttribute('epub:type')||''))||d;all('a',t).forEach(a=>toc.add(norm(a.textContent).o.trim()))}
  for(const i of Object.values(items))if(/ncx/.test(i.getAttribute('media-type')||''))tag(X(str(join(i.getAttribute('href')))),'navLabel').forEach(n=>toc.add(norm(n.textContent).o.trim()));
  const b=[];let pend='';
  const add=(k,t)=>{t=t.replace(/\s+/g,' ').trim();if(!t)return;
    if(pend){const q=b.at(-1);if(k==='p'&&q?.k==='p'&&!/[.؟!:»﴾\])]\s*$/.test(q.t)&&!/^[\d٠-٩]+\s*[-–.)]/.test(t)){q.t+=` ${pend} ${t}`;pend='';return}
      if(k==='p')t=pend+' '+t;else b.push({k:'g',t:pend});pend=''}
    b.push({k,t})};
  for(const r of tag(o,'itemref')){const it=items[r.getAttribute('idref')];if(!it||it===nav||r.getAttribute('linear')==='no')continue;
    const body=doc(join(it.getAttribute('href'))).body;if(!body||/title-?page|cover/i.test(body.className+' '+it.getAttribute('id')))continue;
    let run='';const cutp=()=>{add('p',run);run=''};
    const walk=e=>{for(const n of e.childNodes){
      if(n.nodeType===3){run+=n.data;continue}if(n.nodeType!==1)continue;
      const ty=(n.getAttribute('epub:type')||'')+' '+(n.getAttribute('role')||'');
      if(/pagebreak/.test(ty)){const m=lat(n.getAttribute('title')||n.getAttribute('aria-label')||n.textContent||n.id).match(/\d+/);if(m){const g=`[ص ${m[0]}]`;if(run.trim())run+=` ${g} `;else pend=(pend+' '+g).trim()}continue}
      if(/^(P|DIV|LI|H[1-6]|BLOCKQUOTE|SECTION|ARTICLE|TD|TR|TABLE|UL|OL|DL|DT|DD|ASIDE|HEADER|FOOTER|FIGURE)$/.test(n.tagName)){cutp();
        if(/^H[1-6]$/.test(n.tagName)){walk(n);const t=run;run='';add(+n.tagName[1]>2?'h3':'h2',t)}else if(n.tagName==='P'&&toc.has(norm(n.textContent).o.trim())){add('h2',n.textContent)}else{walk(n);cutp()}}
      else if(n.tagName==='BR')run+=' ';else if(!/^(SCRIPT|STYLE|IMG|SVG|NAV)$/i.test(n.tagName))walk(n)}};
    walk(body);cutp()}
  return{title:one('title'),author:one('creator'),source:one('source'),b,cut:0};
}

/* ---------- مكتبة الكتب: في الجهاز أولًا ثم في قاعدة البيانات ---------- */
let books=new Map(),bdead=ls.get('bdead',{}),bbusy=false,bmore=false;
const bput=x=>tx('readwrite',s=>s.put({...x},`b:${owner()}:${x.id}`)),bcol=()=>db.collection('data/users/'+uid+'/lists/books');
const parts=(id)=>db.collection('data/users/'+uid+'/lists/books/'+id+'/parts');
async function bstored(o){const p=`b:${o}:`;return(await tx('readonly',s=>s.getAll(IDBKeyRange.bound(p,p+'\uffff'))))||[]}
const wantBook=()=>{const id=ls.get('book','sunnah');if(bk.id!==id&&books.get(id)?.text)useBook(id)};
async function booksLocal(){for(const x of await bstored(owner()))if(!books.has(x.id)&&!bdead[x.id])books.set(x.id,x);wantBook();shelf()}
async function booksJoin(prev){
  if(prev!==uid&&prev!=='local'){books=new Map();if(!bk.fixed)useBook('sunnah',true)}
  await booksLocal();
  for(const x of await bstored('local')){if(!books.has(x.id))books.set(x.id,{...x,dirty:true});await bput(books.get(x.id));tx('readwrite',s=>s.delete('b:local:'+x.id))}
  bcol().onSnapshot(s=>{const sure=!s.metadata.fromCache,seen=new Set();
    for(const d of s.docs){const v=d.data();seen.add(d.id);if(!v||bdead[d.id])continue;const x=books.get(d.id),u=+v.updated||0;if(x&&(x.dirty||x.updated>=u))continue;
      books.set(d.id,{id:d.id,title:String(v.title||'بلا عنوان'),author:String(v.author||''),source:String(v.source||''),pages:+v.pages||0,n:+v.n||0,updated:u,old:x?.text,text:null})}
    if(sure){for(const x of [...books.values()])if(!seen.has(x.id)&&!x.dirty&&Date.now()-(x.ack||0)>10000){books.delete(x.id);tx('readwrite',s=>s.delete(`b:${owner()}:${x.id}`));if(bk.id===x.id)useBook('sunnah')}
      for(const id in bdead)if(!seen.has(id)&&bdead[id]===1)delete bdead[id];ls.set('bdead',bdead)}
    shelf();booksSync()},()=>{shelf()});
}
const pulls=new Map();
function pull(x){
  const k=x.id+x.updated;if(!pulls.has(k))pulls.set(k,(async()=>{
    const a=[],one=async i=>{const s=await wait(parts(x.id).doc(x.updated+'-'+i).get(),30000);const t=s.exists?s.data().t:null;if(typeof t!=='string')throw{code:'part'};a[i]=t};
    for(let i=0;i<x.n;i+=5)await Promise.all(Array.from({length:Math.min(5,x.n-i)},(_,j)=>one(i+j)));
    x.text=a.join('');delete x.old;if(books.get(x.id)===x)await bput(x)})().finally(()=>pulls.delete(k)));
  return pulls.get(k)}
async function booksSync(){
  if(!db||!uid||!sub||off())return;if(bbusy){bmore=true;return}bbusy=true;bmore=false;let again=0;
  try{
    for(const[id,n]of Object.entries(bdead))if(n!==1){await wait(bcol().doc(id).delete());const s=await wait(parts(id).get());for(let i=0;i<s.docs.length;i+=5)await Promise.all(s.docs.slice(i,i+5).map(d=>wait(parts(id).doc(d.id).delete())));bdead[id]=1;ls.set('bdead',bdead)}
    for(const x of [...books.values()]){
      if(bmore)break;if(!books.has(x.id))continue;
      if(x.dirty&&x.text!=null){const u=x.updated,t=x.text,N=50000,n=Math.max(1,Math.ceil(t.length/N));
        for(let i=0;i<n;i++)await wait(parts(x.id).doc(u+'-'+i).set({t:t.slice(i*N,(i+1)*N)}),30000);
        await wait(bcol().doc(x.id).set({title:x.title,author:x.author,source:x.source||'',pages:x.pages,n,updated:u}));
        x.n=n;x.ack=Date.now();if(x.updated===u)delete x.dirty;else again=500;if(!books.has(x.id)){again=50;continue}await bput(x);shelf();
        const s=await wait(parts(x.id).get());for(const d of s.docs)if(!d.id.startsWith(u+'-'))await wait(parts(x.id).doc(d.id).delete())}
      else if(x.text==null){await pull(x);shelf();wantBook()}}
  }catch(e){again=e?.code==='quota_exceeded'?0:9000;if(e?.code==='quota_exceeded')toast('امتلأت قاعدة البيانات، والكتاب محفوظ في الجهاز. احذف كتابًا لا تحتاجه')}
  bbusy=false;if(bmore)again=50;if(again)setTimeout(booksSync,again);
}
addEventListener('online',()=>setTimeout(booksSync,1000));
async function useBook(id,quiet){
  const x=id==='sunnah'?bk0:books.get(id);if(!x)return;
  if(!x.fixed&&x.text==null){if(off()||!db)return toast('هذا الكتاب لم يُنزَّل في هذا الجهاز بعد، وسيُنزَّل عند الاتصال');toast('جارٍ تنزيل الكتاب…');try{await pull(x)}catch{return toast('تعذّر تنزيل الكتاب، حاول مرة أخرى')}shelf()}
  if(bk.id!==id||quiet)ls.set('pos:'+bk.id,anchor());
  bk=x;if(!quiet)ls.set('book',id);mount();
}
function mount(){
  if(!$('find').hidden)closeFind();
  if(bk.fixed)src=src0;else src=parse(bk.text).b.map(html);
  const cv=book.querySelector('.cv');cv.querySelector('b').textContent=bk.title;cv.querySelector('span').textContent=[bk.author,bk.pages?`${ar(bk.pages)} صفحة`:''].filter(Boolean).join('، ');
  blocks.forEach(b=>b.remove());cv.insertAdjacentHTML('afterend',src.join('\n'));blocks=all('#book>h2,#book>p');src=blocks.map(b=>b.outerHTML);src=blocks.map(b=>b.innerHTML);
  book.classList.toggle('big',blocks.length>400);heads=all('#book>h2');tocFill();$('bt').textContent=bk.fixed?'شرح السنة للمزني':bk.title;
  book.scrollTop=0;drawBook();toAnchor(ls.get('pos:'+bk.id,null));picked=null;$('pick').hidden=true;
}
function shelf(){
  const w=$('shelf');w.textContent='';
  for(const x of[bk0,...[...books.values()].sort((a,b)=>a.title.localeCompare(b.title,'ar'))]){
    const r=document.createElement('div'),b=document.createElement('button'),t=document.createElement('b'),s=document.createElement('span');r.className='bk';b.className='o';if(x.id===bk.id)b.setAttribute('aria-current','true');
    t.textContent=x.title;s.textContent=[x.author,x.pages?`${ar(x.pages)} صفحة`:'',x.dirty?(sub?(off()?'يُرفع عند الاتصال':'جارٍ الرفع'):'في هذا الجهاز'):!x.fixed&&x.text==null?'لم يُنزَّل بعد':''].filter(Boolean).join(' · ');
    b.append(t,s);b.onclick=()=>{$('library').close();useBook(x.id)};r.append(b);
    if(!x.fixed){const d=document.createElement('button');d.className='ib';d.title='حذف الكتاب';d.setAttribute('aria-label','حذف كتاب '+x.title);d.innerHTML=ic('trash-2');
      d.onclick=()=>{const y=document.createElement('div');y.className='bk ask';const q=document.createElement('span');q.textContent=`حذف «${x.title}» نهائيًا؟ ملفاتك في المحرر لا تتأثر.`;const k=document.createElement('button');k.className='btn bad';k.textContent='حذف';const c=document.createElement('button');c.className='btn sec';c.textContent='إلغاء';c.onclick=shelf;
        k.onclick=()=>{books.delete(x.id);tx('readwrite',s=>s.delete(`b:${owner()}:${x.id}`));bdead[x.id]=2;ls.set('bdead',bdead);if(bk.id===x.id)useBook('sunnah');shelf();booksSync()};y.append(q,k,c);r.replaceWith(y);k.focus()};r.append(d)}
    w.append(r)}
}
$('lib').onclick=()=>{view('list');shelf();$('library').showModal()};
$('lc').onclick=()=>$('library').close();$('library').onclick=e=>{if(e.target===$('library'))$('library').close()};
const view=v=>{$('v-list').hidden=v!=='list';$('v-add').hidden=v!=='add';$('lt').textContent=v==='add'?'إضافة كتاب':'مكتبتي';$('lb').hidden=v!=='add';$('library').scrollTop=0};
$('na').onclick=()=>{view('add');reset();prompt()};$('lb').onclick=()=>{view('list');shelf()};

/* مولّد البرومبت */
function prompt(){
  const T=$('pt').value.trim(),A=$('pa').value.trim(),a=+lat($('p1').value)||0,z=+lat($('p2').value)||0,k=$('pk').value,n=LIM[k],c=a&&z>=a?z-a+1:0;
  $('ph').textContent=z&&a>z?'صفحة البداية أكبر من صفحة النهاية.':c>MAXP?`الحد الأعلى للكتاب ${ar(MAXP)} صفحة، فقسّمه إلى مجلدات.`:c?`${ar(c)} صفحة، تخرج في ${ar(Math.ceil(c/n))} ${Math.ceil(c/n)>10||Math.ceil(c/n)<3?'دفعة':'دفعات'}، كل دفعة ${ar(n)} صفحة أو أقل.`:`كل دفعة ${ar(n)} صفحة أو أقل.`;
  $('pp').value=`أنت ناسخ أمين. حوّل الكتاب المرفق إلى ملف Markdown بالصيغة المحددة أدناه، لأرفعه في برنامج يقرأ هذه الصيغة وحدها.

المطلوب: ${T?`كتاب «${T}»`:'الكتاب المرفق'}${A?`، تأليف ${A}`:''}${c?`، من صفحة ${a} إلى صفحة ${z}`:'، كاملًا'}.${k==='scan'?'\nالملف مصوّر، فاقرأ الصور نفسها بعناية.':''}

قواعد النقل:
1. انقل النص كلمة بكلمة. لا تلخّص ولا تشرح ولا تصحّح ولا تكمل من حفظك ولا من مصدر آخر، ولو كان الكتاب معروفًا لك.
2. أبقِ التشكيل كما هو في الأصل، ولا تضف تشكيلًا من عندك.
3. إذا تعذّرت قراءة كلمة فاكتب مكانها [غير واضح]، ولا تخمّن.
4. احذف الترويسة المتكررة أعلى الصفحات وأرقام الصفحات المطبوعة؛ فالرقم يُكتب في العلامة فقط.

الصيغة:
- ابدأ كل دفعة بترويسة بين سطرين من ---، فيها: title وauthor وsource.
- عند بداية كل صفحة ضع علامة برقمها المطبوع في الكتاب لا رقمها في الملف: [ص 12]. وإن كان الكتاب مجلدات: [ج 2 ص 12].
- إذا انقطعت الجملة بين صفحتين فضع العلامة داخل السطر في موضع الانقطاع، دون سطر جديد. وإلا فضعها في سطر مستقل.
- العنوان الرئيس يسبقه ##، والفرعي يسبقه ###. لا تجعل عنوانًا إلا ما كان عنوانًا في الأصل.
- افصل بين الفقرات بسطر فارغ.
- الآيات بين ﴿ و﴾.
- بيت الشعر في سطر واحد، وبين الشطرين ثلاث نجوم: الصدر *** العجز
- الحاشية: ضع [^1] في موضعها من المتن، واكتب نصها آخر الصفحة في سطر مستقل يبدأ بـ [^1]: 

الدفعات:
- أخرج ${n} صفحة على الأكثر في كل رد، ثم اكتب في آخره سطرًا مستقلًا: [نهاية الجزء]
- توقف بعدها، فإذا كتبتُ لك «أكمل» فأخرج الدفعة التالية من حيث وقفت، بالترويسة نفسها.
- إن كنت تستطيع إنشاء ملفات فضع كل دفعة في ملف بامتداد .md، وإلا فأخرجها داخل كتلة كود واحدة.
- لا تكتب أي كلام خارج هذه الصيغة.

مثال على الشكل فقط، لا تنقل كلماته:
---
title: ${T||'اسم الكتاب'}
author: ${A||'اسم المؤلف'}
source: الطبعة أو الرابط إن وُجد
---

[ص ${a||5}]

## عنوان الباب

نص الفقرة الأولى كما ورد في الكتاب[^1]، ثم جملة تمتد إلى [ص ${(a||5)+1}] الصفحة التالية.

[^1]: نص الحاشية.

[نهاية الجزء]`;
}
for(const i of['pt','pa','p1','p2','pk'])$(i).addEventListener('input',prompt);
$('pc').onclick=async()=>{try{await navigator.clipboard.writeText($('pp').value);$('pc').lastChild.textContent='نُسخ البرومبت'}catch{$('pd').open=true;$('pp').focus();$('pp').select();$('pc').lastChild.textContent='انسخه من المربع'}setTimeout(()=>$('pc').lastChild.textContent='نسخ البرومبت',2500)};

/* الفحص والحفظ */
let got=null;
function reset(){got=null;$('rep').hidden=true;$('px').value='';$('ie').textContent=''}
function report(d){
  const c=check(d);got={d,c};$('rep').hidden=false;$('rt').value=d.title||$('pt').value.trim();$('ra').value=d.author||$('pa').value.trim();
  $('rs').textContent=[c.p.length?`${ar(c.p.length)} صفحة (${lab(c.p[0])} إلى ${lab(c.p.at(-1))})`:'',`${ar(c.h)} من العناوين`,`${ar(c.n)} كلمة`].filter(Boolean).join(' · ');
  $('rw').textContent='';for(const[m,b]of[...c.e.map(m=>[m,1]),...c.w.map(m=>[m,0])]){const l=document.createElement('li');l.textContent=m;if(b)l.className='bad';$('rw').append(l)}
  if(!c.e.length&&!c.w.length){const l=document.createElement('li');l.textContent='الصيغة سليمة، وأرقام الصفحات متصلة.';$('rw').append(l)}
  $('rv').innerHTML=d.b.slice(0,6).map((x,i)=>html(x,'v'+i)).join('');match();$('rep').scrollIntoView({block:'start'});
}
function match(){const t=norm($('rt').value).o.trim(),m=t&&[...books.values()].find(x=>x.text!=null&&norm(x.title).o.trim()===t),bad=!got||got.c.e.length>0;got&&(got.m=m);
  $('ma').hidden=!m;$('ma').disabled=$('sv').disabled=bad;$('sv').className='btn'+(m?' sec':'');$('sv').textContent=m?'حفظه كتابًا مستقلًا':'حفظ في مكتبتي';
  $('mn').textContent=m?`عندك كتاب بهذا الاسم فيه ${ar(m.pages)} صفحة.`:''}
$('rt').oninput=match;
const done=x=>{x.updated=Math.max(Date.now(),(x.updated||0)+1);x.dirty=true;books.set(x.id,x);bput(x).then(ok=>{if(ok==null&&!sub)toast('تعذّر الحفظ في هذا المتصفح، فلا تغلق الصفحة قبل الاتصال')});$('library').close();useBook(x.id);shelf();booksSync();toast(sub?(off()?'حُفظ الكتاب في الجهاز، ويُرفع عند الاتصال':'حُفظ الكتاب في مكتبتك'):'حُفظ الكتاب في هذا الجهاز')};
$('sv').onclick=()=>{if(!got||got.c.e.length)return;const t=$('rt').value.trim();if(!t){$('rt').focus();$('ie2').textContent='اكتب عنوان الكتاب أولًا.';return}$('ie2').textContent='';
  done({id:'b'+newId(),title:t.slice(0,200),author:$('ra').value.trim().slice(0,200),source:got.d.source||'',pages:got.c.p.length,text:got.c.t})};
$('ma').onclick=()=>{const m=got?.m;if(!m)return;const f=pgs(m.text)[0],g=got.c.p[0],first=f&&g&&(g.v-f.v||g.p-f.p)<0,t=first?got.c.t+'\n\n'+m.text:m.text+'\n\n'+got.c.t,c=check({b:parse(t).b});
  if(c.e.length){$('ie2').textContent=c.e[0];return}
  const old=new Set(pgs(m.text).map(lab)),dup=got.c.p.map(lab).filter(x=>old.has(x));
  if(dup.length&&$('ma').dataset.sure!==String(dup.length)){$('ma').dataset.sure=dup.length;$('ie2').textContent=`في الكتاب الآن ${ar(dup.length)} من هذه الصفحات، وستتكرر. اضغط الزر مرة أخرى للمتابعة.`;return}
  delete $('ma').dataset.sure;$('ie2').textContent='';done({...m,text:c.t,pages:c.p.length})};
async function take(files){
  $('ie').textContent='';$('ie2').textContent='';$('rep').hidden=true;const fs=[...files];if(!fs.length)return;
  try{
    const ep=fs.filter(f=>/\.epub$/i.test(f.name)),bad=fs.find(f=>!/\.(epub|md|markdown|txt)$/i.test(f.name));
    if(bad){$('ie').textContent=/\.(pdf|docx?|jpe?g|png|webp|heic)$/i.test(bad.name)?'هذا النوع يُحوَّل أولًا بالبرومبت أعلاه، ثم ترفع الناتج هنا.':'الصيغ المقبولة: ‎.epub و‎.md و‎.txt';return}
    if(ep.length&&fs.length>1){$('ie').textContent='ارفع ملف EPUB وحده.';return}
    if(ep.length){$('ie').textContent='جارٍ قراءة الكتاب…';const d=await epub(ep[0]);$('ie').textContent='';return report(d)}
    if(fs.some(f=>f.size>1e7)){$('ie').textContent='الملف كبير جدًا، والحد ٤ ميجابايت من النص.';return}
    const ds=await Promise.all(fs.map(async f=>{const u=await f.arrayBuffer();let s;try{s=new TextDecoder('utf-8',{fatal:true}).decode(u)}catch{s=new TextDecoder(new Uint8Array(u)[0]===255?'utf-16le':'windows-1256').decode(u)}return parse(s)}));
    const k=d=>{const p=pgs(toText(d.b))[0];return p?p.v*1e6+p.p:1e12};ds.sort((a,b)=>k(a)-k(b));
    report({title:ds.find(d=>d.title)?.title,author:ds.find(d=>d.author)?.author,source:ds.find(d=>d.source)?.source,b:ds.flatMap(d=>d.b),cut:ds.reduce((s,d)=>s+d.cut,0)});
  }catch(e){$('ie').textContent=typeof e==='string'?e:'تعذّرت قراءة الملف. تأكد أنه سليم وغير محمي.'}
}
$('if').onchange=e=>{take(e.target.files);e.target.value=''};
const dz=$('dz');dz.ondragover=e=>{e.preventDefault()};dz.ondrop=e=>{e.preventDefault();take(e.dataTransfer.files)};
$('pg').onclick=()=>{const t=$('px').value;if(!t.trim()){$('ie').textContent='ألصق النص في المربع أولًا.';return}$('ie').textContent='';$('ie2').textContent='';report(parse(t))};

/* فتح نسخة الجهاز أولًا إن تأخر الاتصال */
async function local(){if(ready)return;const m=await stored(owner());if(ready)return;dead=ls.get('dead:'+owner(),{});for(const[k,n]of m)if(!notes.has(k)&&!dead[k])notes.set(k,n);
  /* الاستضافة المستقلة: تعليقات الدرس المحفوظة بجانب النظام تظهر تلقائيًا أول مرة، ثم تبقى نسخة الجهاز هي الأصل */
  if(!window.claude?.use&&!ls.get('seeded-notes')){try{const r=await fetch('../notes/backup.json');if(r.ok){const j=await r.json();let k=0;
    (j.notes||[]).forEach((x,i)=>{if(typeof x?.body!=='string')return;try{JSON.parse(x.body)}catch{return}
      const o={title:String(x.title||''),body:x.body};if([...notes.values()].some(n=>same2(n,o)))return;
      const n={...o,id:'seed'+(i+1),updated:+x.updated||Date.now()};notes.set(n.id,n);put(n);k++});
    ls.set('seeded-notes',1);if(k&&!ls.get('cur'))ls.set('cur','seed1')}}catch{}}
  start();list();booksLocal()}
async function join(){
  if(sub||!window.claude?.use)return;const me=joining={};
  try{
    const[d,u]=await Promise.all([claude.use('db'),claude.use('user')]);const id=d&&u?await u.id():null;if(sub||joining!==me)return;
    if(!id){noDb=!off();await local();status();return}
    const prev=owner(),mem=[...notes.values()];
    if(prev!==id&&prev!=='local'){notes=new Map();cur=null;loading=true;ed.commands.setContent(null,{emitUpdate:false});loading=false;$('title').value='';ready=false}
    const guest=await stored('local'),had=await stored(id);if(sub||joining!==me)return;
    sub=true;db=d;uid=id;ls.set('uid',id);dead=ls.get('dead:'+id,{});
    for(const[k,n]of had)if(!notes.has(k)&&!dead[k])notes.set(k,n);
    for(const n of [...guest.values(),...(prev==='local'?mem:[])]){if(!notes.has(n.id))notes.set(n.id,n);const m=notes.get(n.id);m.dirty=true;put(m);drop(n.id,'local')}
    noDb=false;booksJoin(prev);
    db.collection('data/users/'+uid).onSnapshot(remote,e=>{sub=false;synced=false;state='err';fresh.clear();local().then(status);if(e?.code!=='revoked')setTimeout(join,15000)});
  }catch{await local();status()}finally{if(joining===me)joining=null}
}
const back2=()=>{fresh.clear();status();list();if(ready&&[...notes.values()].some(n=>n.dirty)&&!off())state=state==='err'?'ok':state;if(!sub)join();else{later(300);booksSync()}};
addEventListener('online',()=>{back2();if(!sub)setTimeout(()=>{if(!sub&&noDb&&[...notes.values()].some(n=>n.dirty))toast('عاد الإنترنت. أعد فتح الصفحة لرفع ملفاتك، فهي محفوظة في الجهاز')},9000)});
addEventListener('offline',()=>{fresh.clear();status();list()});
document.addEventListener('visibilitychange',()=>{if(document.hidden)flush();else back2()});
addEventListener('pagehide',flush);
if(!window.claude?.use){noDb=true;local()}
else{setTimeout(local,off()?0:4000);join()}

/* نسخة احتياطية في ملف */
async function backup(){
  const l=sorted();if(!l.length)return toast('لا توجد ملفات بعد');if(!dl)return toast('التنزيل غير متاح هنا');
  const d=new Date(),day=[d.getFullYear(),d.getMonth()+1,d.getDate()].map(x=>String(x).padStart(2,'0')).join('-');
  await dl.save({filename:`نسخة احتياطية ${day}.json`,data:JSON.stringify({app:'sharh-sunnah',v:1,notes:l.map(({title,body,updated})=>({title,body,updated}))})});
}
$('bf').onchange=async e=>{const f=e.target.files[0];e.target.value='';if(!f||!ready)return;
  try{const j=JSON.parse(await f.text());if(!Array.isArray(j.notes))throw 0;let k=0;
    for(const x of j.notes){if(typeof x?.body!=='string')continue;const o={title:String(x.title||''),body:x.body};JSON.parse(o.body);if([...notes.values()].some(n=>same2(n,o)))continue;
      const n={...o,id:newId(),updated:+x.updated||Date.now(),dirty:true};notes.set(n.id,n);put(n);k++}
    if(cur?.blank&&k){cur=null;start()}list();status();later(0);toast(k?`استُعيدت ${ar(k)} من الملفات`:'كل ما في النسخة موجود عندك')}
  catch{toast('هذا ليس ملف نسخة احتياطية من هذه الصفحة')}};
$('br').onclick=()=>{shut();$('bf').click()};

/* ---------- التصدير ---------- */
const nice=s=>(s||'ملاحظات شرح السنة').replace(/[^\p{L}\p{N}\p{M} ._-]/gu,'').trim().slice(0,80)||'ملاحظات';
function toMd(d){
  const inl=n=>(n.content||[]).map(t=>{if(t.type==='hardBreak')return'  \n';let s=t.text||'';const m=(t.marks||[]).map(x=>x.type);const w=(a,b=a)=>{const g=s.match(/^(\s*)([\s\S]*?)(\s*)$/);if(g[2])s=g[1]+a+g[2]+b+g[3]};
    if(m.includes('code'))w('`');if(m.includes('bold'))w('**');if(m.includes('italic'))w('*');if(m.includes('strike'))w('~~');if(m.includes('underline'))w('<u>','</u>');if(m.includes('highlight'))w('<mark>','</mark>');if(m.includes('superscript'))w('<sup>','</sup>');if(m.includes('subscript'))w('<sub>','</sub>');
    const l=(t.marks||[]).find(x=>x.type==='link');return l?`[${s}](${l.attrs.href})`:s}).join('');
  const ind=(s,p,q)=>s.split('\n').map((l,i)=>l?(i?q:p)+l:l).join('\n');
  const bl=n=>{switch(n.type){case'heading':return'#'.repeat(n.attrs.level)+' '+inl(n);case'paragraph':return inl(n);case'horizontalRule':return'---';
    case'codeBlock':return'```\n'+inl(n)+'\n```';case'blockquote':return kids(n).split('\n').map(l=>l?'> '+l:'>').join('\n');
    case'bulletList':return n.content.map(i=>ind(kids(i,'\n'),'- ','  ')).join('\n');case'orderedList':return n.content.map((i,k)=>ind(kids(i,'\n'),(k+(n.attrs?.start||1))+'. ','   ')).join('\n');
    case'taskList':return n.content.map(i=>ind(kids(i,'\n'),i.attrs.checked?'- [x] ':'- [ ] ','  ')).join('\n');
    case'table':{const r=n.content.map(r=>'| '+r.content.map(c=>c.content.map(inl).join(' ').replace(/\|/g,'\\|')).join(' | ')+' |');r.splice(1,0,'|'+' --- |'.repeat(n.content[0].content.length));return r.join('\n')}}return''};
  const kids=(n,j='\n\n')=>(n.content||[]).map(bl).join(j);return kids(d)}
const load=s=>new Promise((y,n)=>{const e=document.createElement('script');e.src=s;e.onload=y;e.onerror=n;document.head.append(e)});
async function toDocx(d,title){
  if(!window.DOCX)await load('docx.js');const D=DOCX,F='Tajawal';let lists=0;const cfg=[];
  const run=(t,x={})=>{if(t.type==='hardBreak')return new D.TextRun({break:1});const g={};for(const m of t.marks||[]){const a=m.attrs||{};
      if(m.type==='bold')g.bold=true;if(m.type==='italic')g.italics=true;if(m.type==='underline')g.underline={};if(m.type==='strike')g.strike=true;if(m.type==='superscript')g.superScript=true;if(m.type==='subscript')g.subScript=true;
      if(m.type==='highlight')g.shading={type:'clear',color:'auto',fill:hex(a.color)||'FAE996'};if(m.type==='textStyle'){if(hex(a.color))g.color=hex(a.color);if(parseInt(a.fontSize))g.size=Math.round(parseInt(a.fontSize)*1.5)}if(m.type==='link'){g.color='1B8354';g.underline={}}}
    return new D.TextRun({text:t.text,font:F,rightToLeft:x.rtl!==false,...x.run,...g})};
  const hex=c=>{let m=/^#([0-9a-f]{6})$/i.exec(c||'');if(m)return m[1].toUpperCase();m=/^rgba?\((\d+), ?(\d+), ?(\d+)/.exec(c||'');return m?m.slice(1,4).map(v=>(+v).toString(16).padStart(2,'0')).join('').toUpperCase():null};
  const par=(n,x={})=>{const a=n.attrs||{},rtl=a.dir!=='ltr',g=a.textAlign;
    const align=g==='center'?'center':g==='justify'?'both':g==='left'?(rtl?'end':'start'):g==='right'?(rtl?'start':'end'):'start';
    const kids=[];if(x.pre)kids.push(run({text:x.pre},{rtl}));
    for(const t of n.content||[]){const l=(t.marks||[]).find(m=>m.type==='link'),r=run(t,{rtl,run:x.run});kids.push(l?new D.ExternalHyperlink({link:l.attrs.href,children:[r]}):r)}
    return new D.Paragraph({bidirectional:rtl,alignment:align,children:kids,spacing:{after:120,line:320},indent:a.indent||x.ind?{start:(a.indent||0)*480+(x.ind||0)}:undefined,...x.p})};
  const H=[40,32,28,26],walk=(n,x={},lv=0)=>{switch(n.type){
    case'paragraph':return[par(n,x)];case'heading':return[par(n,{...x,run:{bold:true,size:H[n.attrs.level-1]},p:{...x.p,heading:'Heading'+n.attrs.level}})];
    case'codeBlock':return[par(n,{...x,run:{font:'Consolas',size:20}})];
    case'horizontalRule':return[new D.Paragraph({border:{bottom:{style:'single',size:6,color:'9DA4AE',space:1}},children:[]})];
    case'blockquote':return n.content.flatMap(k=>walk(k,{...x,ind:360,p:{shading:{type:'clear',color:'auto',fill:'F3FCF6'}}},lv));
    case'bulletList':case'orderedList':{const ref='l'+lists++,o=n.type==='orderedList';cfg.push({reference:ref,levels:Array.from({length:9},(_,i)=>({level:i,format:o?'decimal':'bullet',text:o?`%${i+1}.`:'•',alignment:'start',start:o?(n.attrs?.start||1):1,style:{paragraph:{indent:{start:480*(i+1),hanging:300}}}}))});
      return n.content.flatMap(li=>li.content.flatMap((k,i)=>walk(k,i||k.type!=='paragraph'?{ind:480*(lv+1)}:{p:{numbering:{reference:ref,level:Math.min(8,lv)}}},lv+1)))}
    case'taskList':return n.content.flatMap(li=>li.content.flatMap((k,i)=>walk(k,{ind:480*lv,...(i?{}:{pre:li.attrs.checked?'☑ ':'☐ '})},lv+1)));
    case'table':{const cols=n.content[0].content.reduce((s,c)=>s+(c.attrs?.colspan||1),0),W=9026;return[new D.Table({visuallyRightToLeft:true,width:{size:W,type:'dxa'},columnWidths:Array(cols).fill(Math.floor(W/cols)),rows:n.content.map(r=>new D.TableRow({children:r.content.map(k=>new D.TableCell({columnSpan:k.attrs?.colspan||1,rowSpan:k.attrs?.rowspan||1,margins:{top:60,bottom:60,left:100,right:100},shading:k.type==='tableHeader'?{type:'clear',color:'auto',fill:'F3F4F6'}:undefined,children:k.content.flatMap(b=>walk(b,k.type==='tableHeader'?{run:{bold:true}}:{}))}))}))}),new D.Paragraph({children:[]})]}}return[]};
  const kids=(d.content||[]).flatMap(n=>walk(n));if(title)kids.unshift(par({content:[{type:'text',text:title}]},{run:{bold:true,size:44,color:'1B8354'},p:{heading:'Title'}}));
  return D.Packer.toBlob(new D.Document({title:title||TITLE,creator:'',styles:{default:{document:{run:{font:F,size:26}}}},numbering:{config:cfg},sections:[{properties:{page:{size:{width:11906,height:16838},margin:{top:1440,bottom:1440,left:1440,right:1440}}},children:kids}]}));
}
$('exp').onclick=e=>pop('p-exp',e.currentTarget);
const getDl=()=>window.claude?.use?.('downloads').then(d=>dl=d||dl,()=>{});getDl();addEventListener('online',()=>dl||getDl());
/* خارج claude.ai (استضافة مستقلة): تنزيل المتصفح المعتاد، وفتح الصفحة دون إنترنت */
if(!window.claude?.use){
  dl={save:async({filename,data})=>{const a=document.createElement('a');a.href=URL.createObjectURL(data instanceof Blob?data:new Blob([data]));a.download=filename;document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(a.href),30000)}};
  if(document.querySelector('link[rel=manifest]')&&'serviceWorker'in navigator)navigator.serviceWorker.register('sw.js').catch(()=>{});
}
all('[data-x]').forEach(b=>b.onclick=async()=>{shut();if(!ready)return;
  if(b.dataset.x==='bak'){try{await backup()}catch(e){if(e?.code!=='declined')toast('تعذّر التنزيل، جرّب فتح الصفحة في المتصفح')}return}
  if(ed.isEmpty)return toast('الملف فارغ، اكتب فيه أولًا');
  const t=$('title').value.trim(),x=b.dataset.x;
  try{
    if(x==='copy'){const h=`<div dir="rtl">${t?`<h1></h1>`:''}${ed.getHTML()}</div>`,dv=new DOMParser().parseFromString(h,'text/html');if(t)dv.querySelector('h1').textContent=t;
      await navigator.clipboard.write([new ClipboardItem({'text/html':new Blob([dv.body.innerHTML],{type:'text/html'}),'text/plain':new Blob([(t?t+'\n\n':'')+ed.getText()],{type:'text/plain'})})]);return toast('نُسخ الملف بتنسيقه')}
    if(!dl)return toast('التنزيل غير متاح هنا، استعمل النسخ بالتنسيق');
    const data=x==='md'?(t?`# ${t}\n\n`:'')+toMd(ed.getJSON())+'\n':await toDocx(ed.getJSON(),t);
    await dl.save({filename:nice(t)+'.'+x,data});
  }catch(e){if(e?.code!=='declined')toast(x==='copy'?'تعذّر النسخ من هذا المتصفح':'تعذّر التنزيل، جرّب فتح الصفحة في المتصفح')}
});
setTimeout(()=>{if(!window.DOCX&&!off())load('docx.js').catch(()=>{})},5000);
window.__t={toMd,toDocx,ed};

/* ---------- البداية ---------- */
drawBook();setMode(modes.includes(ls.get('mode'))?ls.get('mode'):'both');sync();
{const o=ls.get('pos',null);if(o&&!ls.get('pos:sunnah'))ls.set('pos:sunnah',o)}const pos0=ls.get('pos:sunnah',null);if(pos0){toAnchor(pos0);document.fonts?.ready.then(()=>bk.fixed&&toAnchor(pos0))}
}
