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
let ready=false,loading=false;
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

/* ---------- الحفظ: في الجهاز فورًا، ثم المزامنة مع حساب الطالب في الخادم ----------
   كل ملف له سجل مستقل في localStorage وفي IndexedDB معًا، باسم صاحب الحساب.
   dirty: فيه تعديل لم يُرفع. base: رقم آخر نسخة رآها الجهاز من الخادم. ops: محاولات الرفع التي لم يصل ردها. */
const guestMode=new URLSearchParams(location.search).has('guest')||!!ls.get('guest',0);if(guestMode)ls.set('guest',1);
let notes=new Map(),cur=null,uid=null,me=null,net='load',busy=false,again=false,timer,dead={},synced=false,asked=false,since=0,bigMsg='',leaving=false;
const owner=()=>uid||ls.get('uid','local');
const idb=new Promise(y=>{try{const r=indexedDB.open('shs',1);r.onupgradeneeded=()=>r.result.createObjectStore('n');r.onsuccess=()=>y(r.result);r.onerror=()=>y(null)}catch{y(null)}});
const tx=async(m,f)=>{const d=await idb;if(!d)return null;return new Promise(y=>{try{const t=d.transaction('n',m),q=f(t.objectStore('n'));t.oncomplete=()=>y(q?.result??true);t.onerror=t.onabort=()=>y(null)}catch{y(null)}})};
let lost=false;
function put(n){const k=`n:${owner()}:${n.id}`,v={...n};let a=true;try{localStorage.setItem('shs:'+k,JSON.stringify(v))}catch{a=false;try{localStorage.removeItem('shs:'+k)}catch{}}
  return tx('readwrite',s=>s.put(v,k)).then(b=>{const l=!a&&!b;if(l!==lost){lost=l;status()}})}
function drop(id,o=owner()){const k=`n:${o}:${id}`;try{localStorage.removeItem('shs:'+k)}catch{}return tx('readwrite',s=>s.delete(k))}
async function stored(o){
  const m=new Map(),pre=`n:${o}:`,take=n=>{if(n?.id&&typeof n.body==='string'&&!((m.get(n.id)?.updated||0)>n.updated))m.set(n.id,{...n})};
  for(const n of(await tx('readonly',s=>s.getAll(IDBKeyRange.bound(pre,pre+'\uffff'))))||[])take(n);
  try{for(let i=0;i<localStorage.length;i++){const k=localStorage.key(i);if(k.startsWith('shs:'+pre))take(ls.get(k.slice(4)))}}catch{}
  return m;
}
const saveDead=()=>ls.set('dead:'+owner(),dead);
const off=()=>navigator.onLine===false;
const say=(t,bad)=>{$('st').textContent=t;$('st').className=bad?'bad':''};
function status(){
  const n=[...notes.values()].filter(n=>n.dirty).length;
  if(lost)say('ذاكرة الجهاز ممتلئة، صدّر نسخة احتياطية الآن',1);
  else if(!ready)say('جارٍ التحميل…');
  else if(net==='guest'){say('وضع الزائر: تدويناتك في هذا الجهاز فقط وقد تضيع، ');const a=document.createElement('a');a.href='#';a.textContent='حمّلها الآن';a.onclick=e=>{e.preventDefault();backup()};$('st').append(a)}
  else if(net==='auth'){say((n?'محفوظ في الجهاز. ':'')+'انتهت الجلسة، ',1);const a=document.createElement('a');a.href='login.html';a.textContent='سجّل الدخول للمزامنة';$('st').append(a)}
  else if(bigMsg)say('محفوظ في الجهاز، ولم يُرفع: '+bigMsg,1);
  else if(n)say(off()||net==='err'||!synced?`محفوظ في الجهاز، ويُرفع عند الاتصال${n>1?` (${ar(n)} ملفات)`:''}`:'محفوظ في الجهاز، وجارٍ الرفع…');
  else say(off()||net==='err'?'دون اتصال، وما تكتبه يُحفظ في الجهاز':synced?'محفوظ ومتزامن':'محفوظ في الجهاز');
}
const rid=()=>Date.now().toString(36)+Math.random().toString(36).slice(2,10),newId=()=>'n'+rid();
const blank=()=>({id:newId(),title:'',body:'',updated:0,base:0,blank:true});
const sorted=()=>[...notes.values()].sort((a,b)=>b.updated-a.updated);
function list(){const s=$('notes'),l=sorted();if(cur&&!notes.has(cur.id))l.unshift(cur);s.textContent='';for(const n of l)s.add(new Option((n.title||(n.blank?'ملف جديد':'بلا عنوان'))+(n.dirty&&(off()||net!=='ok')?' (لم يُرفع بعد)':''),n.id,false,n===cur))}
function open(n){cur=n;if(!n.blank)ls.set('cur',n.id);
  $('title').value=n.title;
  let d=null;try{d=n.body?JSON.parse(n.body):null}catch{}
  loading=true;try{ed.commands.setContent(d,{emitUpdate:false,errorOnInvalidContent:false})}catch{ed.commands.setContent(null,{emitUpdate:false})}loading=false;
  list();count();$('del').disabled=!!n.blank}
function start(){ready=true;if(!ed.isEditable)ed.setEditable(true,false);$('title').disabled=false;
  if(!cur){const id=ls.get('cur','');open(notes.get(id)||sorted()[0]||blank())}status();sync()}
const later=ms=>{clearTimeout(timer);timer=setTimeout(flush,ms)};
let kept=false;
function edited(){if(!cur||!ready||leaving)return;
  cur.title=$('title').value.trim();cur.body=JSON.stringify(ed.getJSON());cur.updated=Math.max(Date.now(),cur.updated+1);cur.dirty=true;delete cur.op;
  if(cur.blank){delete cur.blank;$('del').disabled=false;ls.set('cur',cur.id)}
  if(!kept){kept=true;navigator.storage?.persist?.().catch(()=>{})}
  notes.set(cur.id,cur);put(cur);list();bigMsg='';status();later(1200)}
$('title').disabled=true;$('title').maxLength=280;$('title').oninput=edited;$('title').onkeydown=e=>{if(e.key==='Enter'){e.preventDefault();ed.commands.focus('start')}};

const same2=(n,v)=>n.body===v.body&&n.title===String(v.title||'');
const fromServer=v=>({id:v.id,title:v.title,body:v.body,updated:v.updated,base:v.rev});
/* عُدّل الملف هنا وفي جهاز آخر قبل المزامنة: تبقى النسختان */
function both(n,v){
  const id=n.id;drop(id);const r=fromServer(v);notes.set(id,r);put(r);
  n.id=newId();n.title=((n.title||'بلا عنوان')+' (نسخة هذا الجهاز)').slice(0,300);n.base=0;delete n.op;delete n.ops;n.dirty=true;n.updated=Date.now();notes.set(n.id,n);put(n);
  if(n===cur){$('title').value=n.title;ls.set('cur',n.id)}
  list();toast('عُدّل هذا الملف في جهاز آخر أيضًا، فحُفظت النسختان');
}
async function pull(){
  let redo=false;
  for(;;){const r=await MT.get('notes.pull',{since});
    for(const v of r.notes){const n=notes.get(v.id);if(dead[v.id])continue;
      if(v.deleted){if(n&&!n.dirty&&n.base<v.rev){notes.delete(v.id);drop(v.id);if(n===cur)cur=null}continue}
      if(!n){const x=fromServer(v);notes.set(v.id,x);put(x)}
      else if(!n.dirty&&v.rev>n.base){Object.assign(n,fromServer(v));put(n);if(n===cur)redo=true}}
    since=Math.max(since,r.rev);if(!r.more)break}
  synced=true;ls.set('rev:'+uid,since);
  if(redo&&cur)open(cur);
  if(cur?.blank&&notes.size&&!$('title').value&&ed.isEmpty&&!asked)cur=null;
  start();list();
}
async function pushNote(n){
  const id=n.id,u=n.updated;n.op=n.op||rid();if(!(n.ops||[]).includes(n.op))n.ops=[...(n.ops||[]).slice(-9),n.op];put(n);
  const r=await MT.api('notes.save',{id,title:n.title,body:n.body,updated:u,base:n.base||0,op:n.op});
  if(notes.get(id)!==n)return;
  if(r.conflict){const v=r.conflict;
    if(v.deleted||n.ops.includes(v.op)||same2(n,v)){n.base=v.rev;delete n.op;if(same2(n,v)&&!v.deleted&&n.updated===u)delete n.dirty;put(n)}   // نسختنا السابقة، أو ملف حُذف في جهاز آخر وعُدّل هنا فيبقى
    else both(n,v);return}
  n.base=r.rev;if(n.updated===u){delete n.dirty;delete n.op;delete n.ops}put(n);
}
async function flush(){
  if(!uid||net==='auth'||leaving==='done')return;if(busy){again=true;return}
  if(off()){status();return}
  busy=true;again=false;let retry=0;
  try{
    await pull();
    for(const[id,d]of Object.entries(dead)){if(Date.now()-d.t<7000&&!leaving){retry=3000;continue}
      const r=await MT.api('notes.delete',{id,base:d.base});delete dead[id];saveDead();
      if(r.conflict&&!r.conflict.deleted){const x=fromServer(r.conflict);notes.set(id,x);put(x);toast('عُدّل الملف المحذوف في جهاز آخر، فأُعيد حتى لا يضيع')}}
    for(const n of [...notes.values()])if(n.dirty&&notes.get(n.id)===n){try{await pushNote(n)}catch(e){if(['note_big','note_many','bad','long'].includes(e.error)){bigMsg=e.message;continue}throw e}}
    net='ok';if(!bigMsg&&[...notes.values()].some(n=>n.dirty))retry=retry||700;
    await outbox();
  }catch(e){
    if(e.error==='auth')net='auth';else if(e.error==='must_change'){location.replace('login.html');return}
    else if(e.error==='csrf'){try{await MT.get('me');retry=500}catch{net='err';retry=8000}}
    else{net='err';retry=e.wait?e.wait*1000:8000}
  }
  busy=false;list();status();if(again)retry=300;if(retry&&net!=='auth')later(retry);
}
$('notes').onchange=e=>{const n=notes.get(e.target.value);if(n)open(n)};
$('add').onclick=()=>{if(!ready)return;asked=true;open(blank());$('title').focus()};
$('del').onclick=()=>{const n=cur;if(!n||n.blank)return;
  notes.delete(n.id);drop(n.id);if(n.base||n.ops){dead[n.id]={t:Date.now(),base:n.base||0};saveDead()}cur=null;open(sorted()[0]||blank());status();later(7200);
  toast('حُذف الملف','تراجع',()=>{delete dead[n.id];saveDead();n.dirty=true;delete n.op;n.updated=Date.now();notes.set(n.id,n);put(n);open(n);status();later(0)})};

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
  if(String.fromCharCode(...new Uint8Array(await file.slice(0,4).arrayBuffer()))!=='PK\x03\x04')throw'هذا ليس ملف EPUB حقيقيًا.';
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

/* ---------- مكتبة الكتب: المعتمدة للجميع، والمرفقة تبقى عند صاحبها حتى تعتمدها الإدارة ---------- */
let books=new Map(),bdead={},bbusy=false,bmore=false,editing=null;
const ST={pending:['قيد المراجعة','y'],approved:['معتمد','g'],rejected:['لم يُعتمد','r'],disabled:['أوقفته الإدارة','r']};
const bput=x=>tx('readwrite',s=>s.put({...x},`b:${owner()}:${x.id}`)),bdrop=(id,o=owner())=>tx('readwrite',s=>s.delete(`b:${o}:${id}`));
async function bstored(o){const p=`b:${o}:`;return(await tx('readonly',s=>s.getAll(IDBKeyRange.bound(p,p+'\uffff'))))||[]}
const wantBook=()=>{const id=ls.get('book','sunnah');if(bk.id!==id&&books.get(id)?.text)useBook(id)};
async function booksLocal(){for(const x of await bstored(owner()))if(!books.has(x.id)&&!bdead[x.id])books.set(x.id,x);wantBook();shelf()}
const pulls=new Map();
function pullBook(x){
  if(!pulls.has(x.id))pulls.set(x.id,MT.get('books.text',{id:x.id},{ms:90000}).then(r=>{x.text=r.text;x.tv=r.version;if(books.get(x.id)===x)return bput(x)}).finally(()=>pulls.delete(x.id)));
  return pulls.get(x.id)}
async function booksSync(){
  if((!uid&&net!=='guest')||off()||net==='auth')return;if(bbusy){bmore=true;return}bbusy=true;bmore=false;let wait=0;
  try{
    for(const id of uid?Object.keys(bdead):[]){try{await MT.api('books.delete',{id})}catch(e){if(e.error!=='locked')throw e;toast(e.message)}delete bdead[id];ls.set('bdead:'+uid,bdead)}
    for(const x of uid?[...books.values()]:[])if(x.dirty&&!x.fail&&books.has(x.id)){const u=x.updated;
      try{const r=await MT.api('books.save',{id:x.id,title:x.title,author:x.author,source:x.source,note:x.note,text:x.text},{ms:120000});x.status=r.status;x.version=x.tv=r.version;x.reason='';if(x.updated===u)delete x.dirty;else bmore=true}
      catch(e){if(['net','auth','csrf','server','wait'].includes(e.error))throw e;x.fail=e.message;toast('لم يُرسل الكتاب: '+e.message)}
      if(books.has(x.id))await bput(x);shelf()}
    const l=(await MT.get('books.list')).books,seen=new Set();
    for(const v of l){seen.add(v.id);if(bdead[v.id])continue;const x=books.get(v.id);if(x?.dirty)continue;
      if(x?.mine&&x.status==='pending'&&v.status!=='pending')toast(v.status==='approved'?`اعتُمد كتابك «${v.title}» وظهر لبقية الطلاب`:`لم يُعتمد كتابك «${v.title}». السبب في مكتبتك`);
      const y=Object.assign(x||{},v);if(!x)books.set(v.id,y);await bput(y);
      if(y.text!=null&&y.tv!==v.version||y.mine&&y.text==null){await pullBook(y);if(bk===y)mount()}}
    for(const x of [...books.values()])if(!seen.has(x.id)&&!x.dirty){books.delete(x.id);bdrop(x.id);if(bk.id===x.id){useBook('sunnah');toast(`كتاب «${x.title}» لم يعد متاحًا في المكتبة`)}}
    shelf();wantBook();
  }catch(e){if(e.error==='auth'){net='auth';status()}else wait=10000}
  bbusy=false;if(bmore)wait=100;if(wait)setTimeout(booksSync,wait);
}
async function useBook(id,quiet){
  const x=id==='sunnah'?bk0:books.get(id);if(!x)return;
  if(!x.fixed&&x.text==null){if(off()||!uid)return toast('هذا الكتاب لم يُنزَّل في هذا الجهاز بعد، ويُنزَّل عند الاتصال');toast('جارٍ تنزيل الكتاب…');try{await pullBook(x)}catch{return toast('تعذّر تنزيل الكتاب، حاول مرة أخرى')}shelf()}
  if(bk.id!==id||quiet)ls.set('pos:'+bk.id,anchor());
  bk=x;if(!quiet){ls.set('book',id);track('open_book',x.title)}mount();
}
function mount(){
  if(!$('find').hidden)closeFind();
  if(bk.fixed)src=src0;else src=parse(bk.text).b.map(html);
  const cv=book.querySelector('.cv');cv.querySelector('b').textContent=bk.title;cv.querySelector('span').textContent=[bk.author,bk.pages?`${ar(bk.pages)} صفحة`:'',!bk.fixed&&!bk.mine&&bk.owner?`أرفقه: ${bk.owner}`:''].filter(Boolean).join('، ');
  blocks.forEach(b=>b.remove());cv.insertAdjacentHTML('afterend',src.join('\n'));blocks=all('#book>h2,#book>p');src=blocks.map(b=>b.innerHTML);
  book.classList.toggle('big',blocks.length>400);heads=all('#book>h2');tocFill();$('bt').textContent=bk.fixed?'شرح السنة للمزني':bk.title;
  book.scrollTop=0;drawBook();toAnchor(ls.get('pos:'+bk.id,null));picked=null;$('pick').hidden=true;
}
function shelf(){
  const w=$('shelf'),E=MT.el;w.textContent='';const l=[...books.values()].sort((a,b)=>a.title.localeCompare(b.title,'ar'));
  const item=x=>{const st=x.fail?['لم يُرسل','r']:x.dirty?[off()||net==='err'?'يُرسل عند الاتصال':'جارٍ الإرسال','y']:x.mine?ST[x.status]:null;
    const o=E('button',{class:'o',onclick:()=>{$('library').close();useBook(x.id)}},E('b',{},x.title),E('span',{},[x.author,x.pages?`${ar(x.pages)} صفحة`:'',!x.mine&&x.owner?`أرفقه: ${x.owner}`:'',!x.fixed&&x.text==null?'يُنزَّل عند فتحه':''].filter(Boolean).join(' · ')));if(x.id===bk.id)o.setAttribute('aria-current','true');
    const r=E('div',{class:'bk'},o,st&&E('span',{class:'tag '+st[1]},st[0]));if(!x.mine||x.fixed)return r;
    const can=x.dirty||['pending','rejected'].includes(x.status);
    if(can)r.append(E('button',{class:'ib',title:'تعديل وإعادة التقديم','aria-label':'تعديل كتاب '+x.title,onclick:()=>{if(x.text==null)return toast('يُنزَّل الكتاب عند الاتصال');view('add');reset();editing=x;$('lt').textContent='تعديل الكتاب';prompt();report({title:x.title,author:x.author,source:x.source,b:parse(x.text).b,cut:0});$('rn').value=x.note||''}}));
    if(can){r.lastChild.innerHTML=ic('square-pen');const d=E('button',{class:'ib',title:'حذف الكتاب','aria-label':'حذف كتاب '+x.title});d.innerHTML=ic('trash-2');
      d.onclick=()=>{const k=E('button',{class:'btn bad',onclick:()=>{books.delete(x.id);bdrop(x.id);bdead[x.id]=1;ls.set('bdead:'+owner(),bdead);if(bk.id===x.id)useBook('sunnah');shelf();booksSync()}},'حذف');r.replaceWith(E('div',{class:'bk ask'},E('span',{},`حذف «${x.title}» نهائيًا؟ تعليقاتك لا تتأثر.`),k,E('button',{class:'btn sec',onclick:shelf},'إلغاء')));k.focus()};r.append(d)}
    const info=[x.fail&&`سبب عدم الإرسال: ${x.fail}`,x.reason&&`رد الإدارة: ${x.reason}`,x.note&&`ملاحظتك: ${x.note}`].filter(Boolean);
    return E('div',{},r,...info.map(t=>E('p',{class:'inf'},t)))};
  const mine=l.filter(x=>x.mine),rest=l.filter(x=>!x.mine);
  w.append(E('h3',{},'المكتبة'),item(bk0),...rest.map(item));if(mine.length)w.append(E('h3',{},'كتبي المرفقة'),...mine.map(item));
}
$('lib').onclick=()=>{view('list');shelf();$('library').showModal()};
$('lc').onclick=()=>$('library').close();
all('dialog').forEach(d=>d.addEventListener('click',e=>{if(e.target===d&&!d.dataset.keep)d.close()}));
const view=v=>{$('v-list').hidden=v!=='list';$('v-add').hidden=v!=='add';$('lt').textContent=v==='add'?'إرفاق كتاب':'المكتبة';$('lb').hidden=v!=='add';$('library').scrollTop=0;editing=null};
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
function reset(){got=null;$('rn').value='';$('rsrc').value='';$('rep').hidden=true;$('px').value='';$('ie').textContent=''}
function report(d){
  const c=check(d);got={d,c};$('rep').hidden=false;$('rt').value=d.title||$('pt').value.trim();$('ra').value=d.author||$('pa').value.trim();if(d.source||!$('rsrc').value)$('rsrc').value=d.source||'';
  $('rs').textContent=[c.p.length?`${ar(c.p.length)} صفحة (${lab(c.p[0])} إلى ${lab(c.p.at(-1))})`:'',`${ar(c.h)} من العناوين`,`${ar(c.n)} كلمة`].filter(Boolean).join(' · ');
  $('rw').textContent='';for(const[m,b]of[...c.e.map(m=>[m,1]),...c.w.map(m=>[m,0])]){const l=document.createElement('li');l.textContent=m;if(b)l.className='bad';$('rw').append(l)}
  if(!c.e.length&&!c.w.length){const l=document.createElement('li');l.textContent='الصيغة سليمة، وأرقام الصفحات متصلة.';$('rw').append(l)}
  $('rv').innerHTML=d.b.slice(0,6).map((x,i)=>html(x,'v'+i)).join('');match();$('rep').scrollIntoView({block:'start'});
}
function match(){const t=norm($('rt').value).o.trim(),m=!editing&&t&&[...books.values()].find(x=>x.mine&&x.text!=null&&(x.dirty||['pending','rejected'].includes(x.status))&&norm(x.title).o.trim()===t),bad=!got||got.c.e.length>0;got&&(got.m=m);
  $('ma').hidden=!m;$('ma').disabled=$('sv').disabled=bad;$('sv').className='btn'+(m?' sec':'');$('sv').textContent=editing?'إعادة التقديم للمراجعة':m?'إرساله كتابًا مستقلًا':'إرسال للمراجعة';
  $('mn').textContent=m?`عندك كتاب مرفق بهذا الاسم فيه ${ar(m.pages)} صفحة.`:''}
$('rt').oninput=match;
const done=x=>{x.updated=Math.max(Date.now(),(x.updated||0)+1);x.dirty=true;x.mine=true;x.status=x.status||'pending';delete x.fail;books.set(x.id,x);bput(x).then(ok=>{if(ok==null)toast('تعذّر الحفظ في هذا المتصفح، فلا تغلق الصفحة قبل الاتصال')});editing=null;$('library').close();useBook(x.id);shelf();booksSync();toast(off()?'حُفظ الكتاب في الجهاز، ويُرسل للمراجعة عند الاتصال':'أُرسل الكتاب إلى الإدارة للمراجعة')};
const fields=()=>{const t=$('rt').value.trim(),s=$('rsrc').value.trim(),n=$('rn').value.trim(),bad=(i,m)=>{$('ie2').textContent=m;$(i).focus()};$('ie2').textContent='';
  if(!t)return bad('rt','اكتب عنوان الكتاب.');if(!s)return bad('rsrc','اكتب مصدر الكتاب أو طبعته.');if(n.length<10)return bad('rn','اكتب ملاحظتك للإدارة: من أين أخذت الكتاب، ولماذا تريد اعتماده.');
  return{title:t.slice(0,200),author:$('ra').value.trim().slice(0,200),source:s.slice(0,300),note:n.slice(0,3000)}};
$('sv').onclick=()=>{if(!got||got.c.e.length)return;const f=fields();if(f)done({...(editing||{id:'b'+rid()}),...f,pages:got.c.p.length,text:got.c.t})};
$('ma').onclick=()=>{const m=got?.m;if(!m)return;const fl=fields();if(!fl)return;const f=pgs(m.text)[0],g=got.c.p[0],first=f&&g&&(g.v-f.v||g.p-f.p)<0,t=first?got.c.t+'\n\n'+m.text:m.text+'\n\n'+got.c.t,c=check({b:parse(t).b});
  if(c.e.length){$('ie2').textContent=c.e[0];return}
  const old=new Set(pgs(m.text).map(lab)),dup=got.c.p.map(lab).filter(x=>old.has(x));
  if(dup.length&&$('ma').dataset.sure!==String(dup.length)){$('ma').dataset.sure=dup.length;$('ie2').textContent=`في الكتاب الآن ${ar(dup.length)} من هذه الصفحات، وستتكرر. اضغط الزر مرة أخرى للمتابعة.`;return}
  delete $('ma').dataset.sure;done({...m,...fl,text:c.t,pages:c.p.length})};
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

/* ---------- ملاحظات للإدارة ---------- */
const obox=()=>ls.get('out:'+owner(),[]);
async function outbox(){for(const m of obox()){try{await MT.api('messages.send',m)}catch(e){if(['net','auth','csrf','server','wait'].includes(e.error))throw e;toast('لم تُرسل الملاحظة: '+e.message)}ls.set('out:'+owner(),obox().filter(x=>x.id!==m.id))}}
const place=()=>{const t=book.getBoundingClientRect().top+60;let p=book.querySelector('.pn'),h=null;for(const e of all('.pn',book))if(e.getBoundingClientRect().top<=t)p=e;for(const e of heads)if(e.getBoundingClientRect().top<=t)h=e;
  return[p?.textContent,h?.textContent.replace(TK,'')].filter(Boolean).join('، ')};
let mctx={};
async function msgs(){const w=$('ml'),E=MT.el;const q=obox().map(m=>E('div',{class:'msg'},E('p',{},m.body),E('span',{class:'tag y'},'تُرسل عند الاتصال')));w.replaceChildren(...q);
  try{const r=await MT.get('messages.list');w.replaceChildren(...q,...r.messages.map(m=>E('div',{class:'msg'},E('p',{class:'inf'},[m.book_title,m.place,MT.time(m.created_at)].filter(Boolean).join(' · ')),m.quote&&E('p',{class:'inf'},`«${m.quote}»`),E('p',{},m.body),m.reply?E('p',{class:'rep'},E('b',{},'رد الإدارة: '),m.reply):E('span',{class:'tag'+(m.status==='done'?' g':'')},m.status==='done'?'أُنجزت':'لم تُراجع بعد'))));
    if($('bmsg').classList.contains('dot')){await MT.api('messages.seen');$('bmsg').classList.remove('dot')}}catch{}}
$('bmsg').onclick=()=>{const p=readPick();mctx={book_id:bk.id,book_title:bk.title,place:p?p.ref.split('، ').slice(bk.author?2:1).join('، ')||place():place(),quote:p?p.ps.join('\n').slice(0,900):''};
  $('mc').textContent=[mctx.book_title,mctx.place].filter(Boolean).join('، ');$('mq').textContent=mctx.quote?`«${mctx.quote.slice(0,160)}${mctx.quote.length>160?'…':''}»`:'';$('mq').hidden=!mctx.quote;$('me').textContent='';$('msgd').showModal();msgs()};
$('mx').onclick=()=>$('msgd').close();
$('mf').onsubmit=e=>{e.preventDefault();const b=$('mb').value.trim();if(b.length<3){$('me').textContent='اكتب الملاحظة أولًا.';return}
  ls.set('out:'+owner(),[...obox(),{...mctx,id:'m'+rid(),body:b}]);$('mb').value='';$('me').textContent='';
  if(off()||net!=='ok'){msgs();toast('حُفظت الملاحظة، وتُرسل عند الاتصال')}else outbox().then(()=>{toast('وصلت ملاحظتك إلى الإدارة');msgs()},()=>{msgs();later(3000)})};

/* ---------- الحساب والخروج ---------- */
const track=(type,detail='')=>{if(uid&&!off())MT.api('track',{type,detail:detail.slice(0,200)}).catch(()=>{})};
$('bme').onclick=e=>pop('p-me',e.currentTarget);
$('mbooks').onclick=()=>{shut();$('lib').click()};
const ask=(title,body,opts)=>new Promise(y=>{const d=$('askd');$('at').textContent=title;$('ab').textContent=body;$('aa').replaceChildren(...opts.map(([t,v,c])=>MT.el('button',{class:'btn '+(c||''),onclick:()=>{d.close();y(v)}},t)));d.oncancel=e=>{e.preventDefault()};d.showModal()});
$('mout').onclick=async()=>{shut();if(net==='guest'){ls.set('guest',0);location.replace('login.html');return}
  if(off())return toast('تسجيل الخروج يحتاج إلى اتصال بالإنترنت');
  leaving=true;for(let i=0;i<40&&busy;i++)await new Promise(r=>setTimeout(r,250));
  if(net!=='auth'){await flush();for(let i=0;i<40&&bbusy;i++)await new Promise(r=>setTimeout(r,250));await booksSync()}
  const left=[...notes.values()].filter(n=>n.dirty),bl=[...books.values()].filter(x=>x.dirty),k=left.length+bl.length+obox().length;
  if(k&&!await ask('بعض ملفاتك لم يُرفع',`عدد ما لم يُرفع: ${ar(k)}. إن خرجت الآن بقي محفوظًا في هذا الجهاز، ويُرفع عند دخولك منه بحسابك.`,[['البقاء',false],['الخروج',true,'sec']])){leaving=false;later(100);return}
  try{await MT.api('logout')}catch(e){if(e.error!=='auth'){leaving=false;return toast(e.message)}}
  leaving='done';const o=owner();
  // ما رُفع يُزال من الجهاز لأنه قد يكون مشتركًا، وما لم يُرفع يبقى
  for(const n of notes.values())if(!n.dirty)await drop(n.id,o);for(const x of books.values())if(!x.dirty)await bdrop(x.id,o);
  for(const n of ['uid','cur','rev:'+o])try{localStorage.removeItem('shs:'+n)}catch{}
  location.replace('login.html')};

/* تعليقات كُتبت في هذا الجهاز قبل الحساب */
async function guest(force){
  const g=[...(await stored('local')).values()].filter(n=>n.body);if(!g.length){if(force)toast('لا توجد تعليقات قديمة في هذا الجهاز');return}
  $('mguest').hidden=false;if(!force&&ls.get('noguest:'+uid))return;
  const y=await ask('تعليقات سابقة في هذا الجهاز',`وجدنا ${ar(g.length)} من التعليقات محفوظة في هذا الجهاز من قبل، ولا تتبع حسابًا. هل هي لك وتريد دمجها في حسابك؟`,[['دمجها في حسابي',true],['تركها في الجهاز',false,'sec']]);
  if(!y){ls.set('noguest:'+uid,1);return}
  for(const n of g){if(![...notes.values()].some(x=>same2(x,n))){const x={id:newId(),title:n.title||'',body:n.body,updated:n.updated||Date.now(),base:0,dirty:true};notes.set(x.id,x);await put(x)}await drop(n.id,'local')}
  $('mguest').hidden=true;if(cur?.blank)cur=null;start();list();later(0);toast('دُمجت التعليقات في حسابك')}
$('mguest').onclick=()=>{shut();guest(true)};
$('mdown').onclick=()=>{shut();backup()};

/* ---------- البدء: من الخادم، أو من نسخة الجهاز عند انقطاع الاتصال ---------- */
async function local(){if(ready)return;const o=owner();if(o==='local'&&!guestMode)return;const m=await stored(o);if(ready)return;dead=ls.get('dead:'+o,{});bdead=ls.get('bdead:'+o,{});for(const[k,n]of m)if(!notes.has(k)&&!dead[k])notes.set(k,n);start();list();booksLocal()}
let joining=false;
async function join(){
  if(joining||uid&&net!=='auth')return;joining=true;
  try{
    const last=ls.get('uid',null),r=await MT.get('me',{},{ms:12000}),u=r.user;
    if(!u){if(guestMode){net='guest';$('mname').textContent='زائر';$('madmin').hidden=true;$('bmsg').hidden=true;$('na').hidden=true;$('mdown').hidden=false;toast('أنت زائر: تدويناتك تُحفظ في هذا الجهاز فقط، حمّل نسخة منها حتى لا تضيع');$('mout').textContent='تسجيل الدخول';await local();start();booksSync();status()}else if(ready){net='auth';status()}else location.replace('login.html');return}
    if(u.must_change)return location.replace('login.html');
    if(last&&last!==u.id&&ready){ls.set('uid',u.id);return location.reload()}
    ls.set('guest',0);ls.set('uid',u.id);if(last!==u.id)notes=new Map();uid=u.id;me=u;ls.set('role',u.role);net='ok';
    $('mname').textContent=u.name;$('madmin').hidden=u.role!=='admin';$('bmsg').classList.toggle('dot',r.replies>0);
    await local();const n=notes.size;since=n?ls.get('rev:'+uid,0):0;if(Date.now()-ls.get('full:'+uid,0)>864e5){since=0;ls.set('full:'+uid,Date.now())}
    await flush();booksSync();track('open_app');guest();
  }catch(e){net='err';if(!ls.get('uid',null)){say('تعذّر الاتصال. تحتاج أول مرة إلى الإنترنت.',1);setTimeout(join,5000)}else{await local();status();setTimeout(join,10000)}}
  finally{joining=false}
}
const wake=()=>{if(net==='guest'){status();list();booksSync()}else if(!uid||net==='auth')join();else{status();list();later(200);booksSync()}};
addEventListener('online',wake);addEventListener('offline',()=>{status();list()});
document.addEventListener('visibilitychange',()=>{if(document.hidden)flush();else wake()});
setInterval(()=>{if(!document.hidden&&uid&&!off()&&net!=='auth')later(0)},45000);
if(!ls.get('uid',null)&&off()&&!guestMode)location.replace('login.html');
setTimeout(local,off()?0:2500);join();

/* نسخة احتياطية في ملف */
async function backup(){
  const l=sorted();if(!l.length)return toast('لا توجد ملفات بعد');track('note_export','نسخة احتياطية');
  MT.save(`نسخة احتياطية ${new Date().toLocaleDateString('en-CA')}.json`,JSON.stringify({app:'sharh-sunnah',v:1,notes:l.map(({title,body,updated})=>({title,body,updated}))}));
}
$('bf').onchange=async e=>{const f=e.target.files[0];e.target.value='';if(!f||!ready)return;
  try{const j=JSON.parse(await f.text());if(!Array.isArray(j.notes))throw 0;let k=0;
    for(const x of j.notes){if(typeof x?.body!=='string')continue;const o={title:String(x.title||''),body:x.body};JSON.parse(o.body);if([...notes.values()].some(n=>same2(n,o)))continue;
      const n={...o,id:newId(),updated:+x.updated||Date.now(),base:0,dirty:true};notes.set(n.id,n);put(n);k++}
    if(cur?.blank&&k){cur=null;start()}list();status();later(0);toast(k?`استُعيدت ${ar(k)} من الملفات`:'كل ما في النسخة موجود عندك')}
  catch{toast('هذا ليس ملف نسخة احتياطية من هذا النظام')}};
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
if('serviceWorker'in navigator)navigator.serviceWorker.register('sw.js').catch(()=>{});
all('[data-x]').forEach(b=>b.onclick=async()=>{shut();if(!ready)return;
  if(b.dataset.x==='bak'){try{await backup()}catch(e){if(e?.code!=='declined')toast('تعذّر التنزيل، جرّب فتح الصفحة في المتصفح')}return}
  if(ed.isEmpty)return toast('الملف فارغ، اكتب فيه أولًا');
  const t=$('title').value.trim(),x=b.dataset.x;
  try{
    if(x==='copy'){const h=`<div dir="rtl">${t?`<h1></h1>`:''}${ed.getHTML()}</div>`,dv=new DOMParser().parseFromString(h,'text/html');if(t)dv.querySelector('h1').textContent=t;
      await navigator.clipboard.write([new ClipboardItem({'text/html':new Blob([dv.body.innerHTML],{type:'text/html'}),'text/plain':new Blob([(t?t+'\n\n':'')+ed.getText()],{type:'text/plain'})})]);track('note_export',t);return toast('نُسخ الملف بتنسيقه')}
    const data=x==='md'?(t?`# ${t}\n\n`:'')+toMd(ed.getJSON())+'\n':await toDocx(ed.getJSON(),t);
    MT.save(nice(t)+'.'+x,data,x==='md'?'text/markdown':'');track('note_export',t);
  }catch(e){if(e?.code!=='declined')toast(x==='copy'?'تعذّر النسخ من هذا المتصفح':'تعذّر التنزيل، جرّب فتح الصفحة في المتصفح')}
});
setTimeout(()=>{if(!window.DOCX&&!off())load('docx.js').catch(()=>{})},5000);
window.__t={toMd,toDocx,ed};

/* ---------- البداية ---------- */
drawBook();setMode(modes.includes(ls.get('mode'))?ls.get('mode'):'both');sync();
{const o=ls.get('pos',null);if(o&&!ls.get('pos:sunnah'))ls.set('pos:sunnah',o)}const pos0=ls.get('pos:sunnah',null);if(pos0){toAnchor(pos0);document.fonts?.ready.then(()=>bk.fixed&&toAnchor(pos0))}
}
