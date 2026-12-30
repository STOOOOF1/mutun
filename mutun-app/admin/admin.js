/* لوحة الإدارة. كل ما يكتبه الطلاب يُعرض نصًا عبر عناصر الصفحة لا كود HTML، فلا يُنفَّذ منه شيء. */
{
const $=i=>document.getElementById(i),{api,get,ar,time,device,wa,el,save}=MT,m=$('m'),d=$('d');
let tt;const toast=t=>{$('t').textContent=t;$('t').hidden=false;clearTimeout(tt);tt=setTimeout(()=>$('t').hidden=true,4000)};
const guard=async f=>{try{return await f()}catch(e){if(e.error==='auth')location.href='../system/login.html';else if(d.open&&d.querySelector('.err')){const x=d.querySelector('.err');x.textContent=e.message;x.hidden=false}else toast(e.message||'حدث خطأ')}};
const btn=(t,f,c='')=>el('button',{type:'button',class:'btn sm '+c,onclick:e=>{const b=e.currentTarget;b.disabled=true;Promise.resolve(guard(f)).finally(()=>b.disabled=false)}},t);
const LTR=t=>el('bdi',{dir:'ltr'},t||'—');
/* الطالب يُعرض دائمًا باسمه واسم المستخدم والبريد والجوال حتى لا يلتبس متشابهان */
const who=(u,link=true)=>u.uid||u.id?el('div',{},link?el('button',{class:'lk',onclick:()=>location.hash='student-'+(u.uid||u.id)},u.name):el('b',{},u.name),el('div',{class:'mut'},LTR(u.username),' · ',LTR(u.email),' · ',LTR(u.phone))):el('span',{class:'mut'},'—');
const ST={active:['مفعّل','g'],suspended:['موقوف','r'],pending:['قيد المراجعة','y'],approved:['معتمد','g'],rejected:['مرفوض','r'],disabled:['موقوف عن الطلاب','r'],open:['جديدة','y'],done:['منجزة','g']};
const tag=s=>el('span',{class:'tag '+(ST[s]?.[1]||'')},ST[s]?.[0]||s);
const tab=(h,rows,empty='لا يوجد شيء بعد.')=>rows.length?el('div',{class:'sc'},el('table',{},el('thead',{},el('tr',{},h.map(x=>el('th',{scope:'col'},x)))),el('tbody',{},rows.map(r=>el('tr',{},r.map(c=>c instanceof Node&&c.tagName==='TD'?c:el('td',{},c))))))):el('p',{class:'mut'},empty);
const W=(...k)=>el('td',{class:'w'},...k);
const size=b=>b>1048576?ar((b/1048576).toFixed(1))+' ميجابايت':ar(Math.ceil(b/1024))+' كيلوبايت';
const pager=(total,per,page,go)=>total>per?el('div',{class:'pg'},page>0&&btn('السابق',()=>go(page-1),'sec'),el('span',{class:'mut'},`صفحة ${ar(page+1)} من ${ar(Math.ceil(total/per))}`),(page+1)*per<total&&btn('التالي',()=>go(page+1),'sec')):null;
/* نافذة تأكيد مع حقول اختيارية */
function ask(title,body,fields,label,run,cls=''){
  const f={},er=el('p',{class:'err',role:'alert',hidden:true});
  d.replaceChildren(el('h2',{},title),...[].concat(body||[]).map(x=>typeof x==='string'?el('p',{},x):x),el('form',{onsubmit:e=>{e.preventDefault();er.hidden=true;const b=e.target.querySelector('.go');b.disabled=true;guard(()=>run(Object.fromEntries(Object.entries(f).map(([k,x])=>[k,x.value])))).finally(()=>b.disabled=false)}},
    ...fields.map(([k,l,o={}])=>{const {area,value,...p}=o,i=f[k]=el(area?'textarea':'input',p);if(value!=null)i.value=value;return el('label',{},l,i)}),er,el('div',{class:'acts'},el('button',{class:'btn go '+cls},label),el('button',{type:'button',class:'btn sec',onclick:()=>d.close()},'إلغاء'))));
  if(!d.open)d.showModal();
}
const show=(...k)=>{d.replaceChildren(...k,el('div',{class:'acts',style:'margin-top:14px'},el('button',{class:'btn sec',onclick:()=>d.close()},'إغلاق')));if(!d.open)d.showModal()};
const REASON=['reason','السبب (اختياري، يُحفظ في سجل الإجراءات)',{maxlength:500}];

/* عرض التعليق: عناصر معروفة فقط، والنص يُضاف نصًا */
function rich(n){
  const k=()=>(n.content||[]).map(rich);
  switch(n.type){case'text':{let e=document.createTextNode(n.text||'');for(const x of n.marks||[]){const t={bold:'b',italic:'i',underline:'u',strike:'s',code:'code',highlight:'mark',superscript:'sup',subscript:'sub'}[x.type];if(t)e=el(t,{},e);else if(x.type==='textStyle'&&/^#[0-9a-f]{6}$/i.test(x.attrs?.color||'')){const s=el('span',{},e);s.style.color=x.attrs.color;e=s}}return e}
    case'hardBreak':return el('br');case'horizontalRule':return el('hr');case'paragraph':return el('p',{},...k());case'heading':return el('h'+Math.min(4,Math.max(2,(+n.attrs?.level||1)+1)),{},...k());
    case'blockquote':case'codeBlock':return el(n.type==='codeBlock'?'pre':'blockquote',{},...k());case'bulletList':case'taskList':return el('ul',{},...k());case'orderedList':return el('ol',{},...k());case'listItem':return el('li',{},...k());case'taskItem':return el('li',{},n.attrs?.checked?'☑ ':'☐ ',...k());
    case'table':return el('table',{},el('tbody',{},...k()));case'tableRow':return el('tr',{},...k());case'tableCell':case'tableHeader':return el('td',{},...k());default:return el('div',{},...k())}
}

const V={
async overview(){
  const o=await get('admin.overview'),c=(n,l,h,hot)=>el(h?'a':'div',{href:h,class:hot?'hot':typeof n==='string'?'sz':''},el('b',{},typeof n==='string'?n:ar(n)),el('span',{},l)),mx=Math.max(1,...o.days.map(x=>x.n));badge(o);
  const old=!o.last_backup||Date.now()-new Date(o.last_backup.replace(' ','T')+'Z')>7*864e5;
  const day=s=>new Date(s+'T12:00').toLocaleDateString('ar-SA-u-ca-gregory-nu-arab',{day:'numeric',month:'short'});
  return[old&&el('p',{class:'err',style:'margin-bottom:16px'},o.last_backup?'مرّ أكثر من أسبوع على آخر نسخة احتياطية. ':'لم تُؤخذ نسخة احتياطية بعد. ',el('a',{href:'#backup'},'خذ نسخة الآن')),el('h2',{},'نظرة عامة'),
    el('div',{class:'st'},c(o.students,'طالب','#students'),c(o.new_day,'جديد اليوم'),c(o.new_week,'جديد هذا الأسبوع'),c(o.active_day,'نشط اليوم'),c(o.active_week,'نشط هذا الأسبوع'),c(o.logins_day,'دخول اليوم'),c(o.logins_week,'دخول هذا الأسبوع'),c(o.notes,'تعليق'),c(o.books,'كتاب مرفق'),c(o.pending,'كتاب بانتظار المراجعة','#books',o.pending>0),c(o.messages,'ملاحظة جديدة','#messages',o.messages>0),c(size(o.db_bytes),'حجم القاعدة')),
    el('h2',{},'النشاط في آخر ٣٠ يومًا'),el('p',{class:'mut'},`أعلى يوم: ${ar(mx)} حدثًا. مرّر على العمود لتفاصيله.`),el('div',{class:'ch',role:'img','aria-label':'أحداث كل يوم في آخر ٣٠ يومًا'},...o.days.map(x=>{const b=el('div',{title:`${day(x.d)}: ${ar(x.n)} حدث، ${ar(x.u)} مستخدم`});b.style.height=x.n/mx*100+'%';return b})),el('div',{class:'cx'},el('span',{},day(o.days[0].d)),el('span',{},day(o.days.at(-1).d)))]},

async students(){
  const s=V.s??={q:'',sort:'created',dir:'desc',page:0},box=el('div'),go=async()=>{const r=await get('admin.students',s);const th=(k,l)=>el('button',{onclick:()=>{s.dir=s.sort===k&&s.dir==='desc'?'asc':'desc';s.sort=k;s.page=0;guard(go)}},l+(s.sort===k?(s.dir==='desc'?' ▾':' ▴'):''));
    box.replaceChildren(tab([th('name','الطالب'),th('created','التسجيل'),th('login','آخر دخول'),th('seen','آخر نشاط'),th('notes','التعليقات'),th('books','الكتب'),th('status','الحالة')],r.students.map(u=>[who(u),time(u.created_at),time(u.last_login_at),time(u.last_seen_at),ar(u.notes),ar(u.books),u.role==='admin'?el('span',{class:'tag'},'مدير'):tag(u.status)]),'لا نتائج.'),pager(r.total,50,s.page,p=>{s.page=p;return go()})||'')};
  let t;const q=el('input',{type:'search',placeholder:'الاسم أو اسم المستخدم أو البريد أو الجوال',oninput:()=>{clearTimeout(t);t=setTimeout(()=>{s.q=q.value;s.page=0;guard(go)},300)}});q.value=s.q;await go();
  return[el('h2',{},'الطلاب'),el('div',{class:'fl'},el('label',{class:'q'},'بحث',q)),box]},

async student(id){
  const r=await get('admin.student',{id}),u=r.student,re=()=>route(),adm=u.role==='admin';
  const reset=()=>ask('تعيين كلمة سر مؤقتة',`تتوقف كلمة سر ${u.name} الحالية وتنتهي كل جلساته، ويُطلب منه تغيير المؤقتة عند أول دخول.`,[REASON],'تعيين',async f=>{const x=await api('admin.reset',{id:u.id,...f});const msg=`السلام عليكم ${u.name}، هذه كلمة سر مؤقتة لحسابك في نظام شرح السنة.\nاسم المستخدم: ${u.username}\nكلمة السر: ${x.password}\n${x.site?x.site+'\n':''}سيُطلب منك تغييرها عند الدخول.`;
    show(el('h2',{},'كلمة السر المؤقتة'),el('p',{},'تظهر مرة واحدة فقط. أرسلها إلى الطالب الآن.'),el('p',{class:'pw'},x.password),el('div',{class:'acts'},btn('نسخ الرسالة',async()=>{await navigator.clipboard.writeText(msg);toast('نُسخت الرسالة')},'sec'),u.phone.startsWith('+9665')&&el('a',{class:'btn sm',href:wa(u.phone,msg),target:'_blank',rel:'noopener'},'إرسالها واتساب')));re()});
  const stat=()=>{const on=u.status==='active';ask(on?'إيقاف الحساب':'تفعيل الحساب',on?`لن يستطيع ${u.name} الدخول، وتنتهي جلساته. وتبقى بياناته محفوظة.`:`يعود ${u.name} إلى استعمال حسابه.`,[REASON],on?'إيقاف':'تفعيل',async f=>{await api('admin.status',{id:u.id,status:on?'suspended':'active',...f});d.close();toast('تم');re()},on?'bad':'')};
  const edit=()=>ask('تعديل البيانات','',[['name','الاسم الظاهر',{value:u.name}],['username','اسم المستخدم',{value:u.username}],['email','البريد',{value:u.email,dir:'ltr'}],['phone','الجوال',{value:u.phone,dir:'ltr'}],REASON],'حفظ',async f=>{await api('admin.edit',{id:u.id,...f});d.close();toast('حُفظت البيانات');re()});
  const del=()=>ask('حذف الحساب نهائيًا',[`يُحذف حساب ${u.name}، ومعه ${ar(r.notes.length)} من التعليقات، وملاحظاته، وسجل استخدامه، وكتبه غير المعتمدة. لا يمكن التراجع.`,'أما كتبه المعتمدة فتبقى في المكتبة دون اسمه.'],[['confirm',`للتأكيد اكتب اسم المستخدم: ${u.username}`,{autocomplete:'off'}],REASON],'حذف نهائي',async f=>{await api('admin.delete',{id:u.id,...f});d.close();toast('حُذف الحساب');location.hash='students'},'bad');
  const read=n=>async()=>{const x=await api('admin.note',{uid:u.id,id:n.id});let b;try{b=rich(JSON.parse(x.note.body))}catch{b='تعذّر عرض التعليق.'}show(el('h2',{},x.note.title||'بلا عنوان'),el('p',{class:'mut'},`${u.name}، آخر تعديل ${time(x.note.changed_at)}. سُجّل اطلاعك في سجل الإجراءات.`),el('div',{class:'rd'},b))};
  return[el('p',{},el('a',{href:'#students'},'كل الطلاب')),el('h2',{},u.name,' ',adm?el('span',{class:'tag'},'مدير'):tag(u.status)),
    el('dl',{},...[['اسم المستخدم',LTR(u.username)],['البريد',LTR(u.email)],['الجوال',LTR(u.phone)],['التسجيل',time(u.created)],['آخر دخول',time(u.last_login)],['آخر نشاط',time(u.last_seen)],['وافق على الإفصاح',u.privacy_at?`${time(u.privacy_at)}، نسخة ${u.privacy_version}`:'—']].flatMap(([a,b])=>[el('dt',{},a),el('dd',{},b)])),
    el('div',{class:'acts'},!adm&&btn('كلمة سر مؤقتة',reset),!adm&&btn(u.status==='active'?'إيقاف الحساب':'تفعيل الحساب',stat,'sec'),btn('إنهاء كل الجلسات',async()=>{await api('admin.kick',{id:u.id});toast('أُنهيت الجلسات');re()},'sec'),btn('تعديل البيانات',edit,'sec'),u.phone.startsWith('+9665')&&!adm&&el('a',{class:'btn sec sm',href:wa(u.phone,`السلام عليكم ${u.name}`),target:'_blank',rel:'noopener'},'مراسلة واتساب'),!adm&&btn('حذف الحساب',del,'bad')),
    el('h2',{},'التعليقات'),tab(['العنوان','الحجم','أُنشئ','آخر تعديل',''],r.notes.map(n=>[W(n.title||'بلا عنوان'),`${ar(n.size)} حرف`,time(n.created_at),time(n.changed_at),btn('مراجعة',read(n),'sec')])),
    el('h2',{},'الكتب المرفقة'),tab(['الكتاب','الحالة','أُرفق'],r.books.map(b=>[W(b.title),tag(b.status),time(b.created_at)])),
    el('h2',{},'الجلسات الحالية'),r.remembered?el('p',{class:'mut'},`أجهزة محفوظة بخيار «تذكّرني»: ${ar(r.remembered)}`):'',tab(['الجهاز','الشبكة','بدأت','آخر نشاط'],r.sessions.map(s=>[device(s.ua),LTR(s.ip),time(s.created_at),time(s.seen_at)]),'لا توجد جلسات مفتوحة.'),
    el('h2',{},'آخر ١٠٠ حدث'),tab(['الوقت','الحدث','التفاصيل','الجهاز','الشبكة'],r.events.map(e=>[time(e.created_at),EV[e.type]||e.type,W(e.detail),device(e.ua),LTR(e.ip)]))]},

async books(){
  const r=await get('admin.books');badge({pending:r.books.filter(b=>b.status==='pending').length});
  const act=(b,s,t,l,c)=>()=>ask(t,s==='rejected'?'يصل السبب إلى الطالب، ويبقى الكتاب عنده وحده، ويستطيع تعديله وإعادة تقديمه.':s==='approved'?`يظهر «${b.title}» في مكتبة جميع الطلاب${b.name?` منسوبًا إلى ${b.name}`:''}.`:'يختفي الكتاب عن الطلاب، وتبقى تعليقاتهم محفوظة.',[['reason',s==='rejected'?'سبب الرفض (مطلوب)':'ملاحظة (اختياري)',{area:1,maxlength:2000,required:s==='rejected'}]],l,async f=>{await api('admin.book',{id:b.id,version:b.version,status:s,...f});d.close();toast('حُفظ القرار');route()},c);
  const acts=b=>[b.status!=='approved'&&btn('اعتماد',act(b,'approved','اعتماد الكتاب','اعتماد')),b.status==='pending'&&btn('رفض',act(b,'rejected','رفض الكتاب','رفض','bad'),'bad'),b.status==='approved'&&btn('إيقاف عن الطلاب',act(b,'disabled','إيقاف الكتاب','إيقاف','bad'),'sec')];
  const read=b=>async()=>{const x=await get('books.text',{id:b.id},{ms:90000});b.version=x.version;show(el('h2',{},b.title),el('p',{class:'mut'},[b.author,`${ar(b.pages)} صفحة`,size(b.bytes)].filter(Boolean).join(' · ')),el('div',{class:'rd'},x.text),el('div',{class:'acts'},...acts(b)))};
  const card=b=>el('div',{class:'it'},el('h3',{},b.title,' ',tag(b.status)),el('div',{class:'id'},[b.author,`${ar(b.pages)} صفحة`,size(b.bytes),time(b.updated_at)].filter(Boolean).join(' · ')),who(b.uid?{uid:b.uid,name:b.name,username:b.username,email:b.email,phone:b.phone}:{}),el('div',{class:'bx'},el('p',{},el('b',{},'المصدر: '),b.source),el('p',{style:'margin:0'},el('b',{},'ملاحظة الطالب: '),b.note)),b.reason&&el('p',{},el('b',{},'سبب القرار: '),b.reason),el('div',{class:'acts'},btn('قراءة النص كاملًا',read(b),'sec'),...acts(b)));
  const p=r.books.filter(b=>b.status==='pending'),o=r.books.filter(b=>b.status!=='pending');
  return[el('h2',{},'بانتظار المراجعة'),...(p.length?p.map(card):[el('p',{class:'mut'},'لا توجد كتب بانتظار المراجعة.')]),el('h2',{},'القرارات السابقة'),...(o.length?o.map(card):[el('p',{class:'mut'},'لا توجد قرارات بعد.')])]},

async messages(){
  const r=await get('admin.messages');badge({messages:r.messages.filter(x=>x.status==='open').length});
  return[el('h2',{},'ملاحظات الطلاب'),...(r.messages.length?r.messages.map(x=>el('div',{class:'it'},el('div',{class:'li',style:'border:0;padding:0 0 6px'},who(x),el('span',{},tag(x.status),' ',el('span',{class:'mut'},time(x.created_at)))),el('div',{class:'id'},[x.book_title,x.place].filter(Boolean).join('، ')),x.quote&&el('div',{class:'bx'},`«${x.quote}»`),el('p',{},x.body),x.reply&&el('div',{class:'bx'},el('b',{},'ردك: '),x.reply),
    el('div',{class:'acts'},btn(x.reply?'تعديل الرد':'رد',()=>ask('الرد على الملاحظة',x.body,[['reply','الرد',{area:1,maxlength:3000,required:true,value:x.reply||''}]],'إرسال الرد',async f=>{await api('admin.reply',{id:x.id,...f});d.close();toast('وصل الرد إلى الطالب');route()})),btn(x.status==='open'?'تعليمها منجزة':'إعادة فتحها',async()=>{await api('admin.reply',{id:x.id,open:x.status!=='open'});route()},'sec')))):[el('p',{class:'mut'},'لا توجد ملاحظات بعد.')]),
    el('h2',{},'ملاحظات إرفاق الكتب'),...(r.books.length?r.books.map(b=>el('div',{class:'it'},who({uid:b.uid,name:b.name,username:b.username,email:b.email,phone:b.phone}),el('p',{style:'margin-top:8px'},el('b',{},b.title),' ',tag(b.status)),el('p',{},b.note),el('a',{href:'#books'},'مراجعة الكتب'))):[el('p',{class:'mut'},'لا توجد كتب مرفقة.')])]},

async events(){
  const s=V.e??={q:'',type:'',from:'',to:'',page:0},box=el('div'),go=async()=>{const r=await get('admin.events',s);box.replaceChildren(el('p',{class:'mut'},`عدد الأحداث: ${ar(r.total)}`),tab(['الوقت','الحدث','الطالب','التفاصيل','الجهاز','الشبكة'],r.events.map(e=>[time(e.created_at),e.type==='login_fail'||e.type==='login_blocked'?el('span',{class:'tag r'},EV[e.type]):EV[e.type]||e.type,who({uid:e.uid,name:e.name,username:e.username,email:e.email,phone:e.phone}),W(e.detail),device(e.ua),LTR(e.ip)]),'لا نتائج.'),pager(r.total,100,s.page,p=>{s.page=p;return go()})||'')};
  let t;const f=(k,p)=>{const i=el('input',{...p,oninput:()=>{clearTimeout(t);t=setTimeout(()=>{s[k]=i.value;s.page=0;guard(go)},300)}});i.value=s[k];return i},ty=el('select',{onchange:()=>{s.type=ty.value;s.page=0;guard(go)}},el('option',{value:''},'كل الأحداث'),...Object.entries(EV).map(([k,l])=>el('option',{value:k},l)));ty.value=s.type;await go();
  return[el('h2',{},'سجل التتبع'),el('div',{class:'fl'},el('label',{class:'q'},'الطالب أو عنوان الشبكة',f('q',{type:'search'})),el('label',{},'نوع الحدث',ty),el('label',{},'من',f('from',{type:'date'})),el('label',{},'إلى',f('to',{type:'date'})),btn('تصدير CSV',async()=>{const u=new URLSearchParams({a:'admin.events.csv',...s});const r=await fetch('../api/index.php?'+u);if(!r.ok)throw new Error('تعذّر التصدير');save(`سجل التتبع ${new Date().toLocaleDateString('en-CA')}.csv`,await r.blob())},'sec')),box]},

async log(page=0){
  const A={reset:'كلمة سر مؤقتة',suspend:'إيقاف حساب',activate:'تفعيل حساب',kick:'إنهاء جلسات',edit:'تعديل بيانات',delete:'حذف حساب',note_view:'مراجعة تعليق',book_approved:'اعتماد كتاب',book_rejected:'رفض كتاب',book_disabled:'إيقاف كتاب',reply:'رد على ملاحظة',message_done:'تغيير حالة ملاحظة',backup:'نسخة احتياطية',log_export:'تصدير السجل'};
  const box=el('div'),go=async p=>{const r=await get('admin.log',{page:p});box.replaceChildren(tab(['الوقت','الإجراء','على','السبب','المدير'],r.log.map(x=>[time(x.created_at),A[x.action]||x.action,W(x.target),W(x.reason||'—'),x.name||'—'])),pager(r.total,100,p,go)||'')};await go(0);return[el('h2',{},'سجل إجراءات الإدارة'),box]},

async backup(){
  const o=await get('admin.overview');badge(o);
  return[el('h2',{},'النسخ الاحتياطي'),el('p',{},'آخر نسخة: ',el('b',{},time(o.last_backup))),el('p',{},'النسخة ملف واحد فيه القاعدة كاملة: الحسابات، والتعليقات، والكتب المرفقة، والملاحظات، والسجلات. احفظه في مكان آمن خارج الاستضافة، لأن فيه بيانات الطلاب.'),
    el('div',{class:'acts'},btn('تنزيل نسخة كاملة',()=>ask('تنزيل نسخة كاملة','اكتب كلمة سرك للتأكيد.',[['password','كلمة السر',{type:'password',autocomplete:'current-password',required:true}]],'تنزيل',async f=>{const b=await api('admin.backup',f,{raw:true,ms:300000});save(`mutun ${new Date().toLocaleDateString('en-CA')}.sql.gz`,b);d.close();toast('نُزّلت النسخة');route()}))),
    el('p',{class:'mut',style:'margin-top:16px'},'طريقة الاستعادة، وطريقة النسخ التلقائي كل أسبوع، في ملف README.')]}
};
let EV={};
const badge=o=>{if('pending'in o)$('nb').textContent=o.pending?ar(o.pending):'';if('messages'in o)$('nm').textContent=o.messages?ar(o.messages):''};
let seq=0;
async function route(){
  const h=location.hash.slice(1)||'overview',[,id]=h.match(/^student-(\d+)$/)||[],k=id?'students':V[h]?h:'overview',n=++seq;
  document.querySelectorAll('nav a').forEach(a=>a.classList.toggle('on',a.hash==='#'+k));
  const r=await guard(()=>id?V.student(+id):V[k]());if(n!==seq)return;
  m.replaceChildren(...(r||[el('p',{class:'mut'},'تعذّر التحميل. حدّث الصفحة.')]).filter(x=>x));if(route.last!==h)scrollTo(0,0);route.last=h;
}
addEventListener('hashchange',()=>{if(d.open)d.close();route()});d.addEventListener('click',e=>{if(e.target===d)d.close()});
guard(async()=>{const r=await get('me');if(r.user?.role!=='admin')throw{error:'auth'};EV=(await get('admin.events',{type:'register'})).types;const o=await get('admin.overview');badge(o);await route()});
}
