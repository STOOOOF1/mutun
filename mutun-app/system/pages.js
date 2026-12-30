/* صفحات الدخول والتسجيل والحساب */
{
const $=i=>document.getElementById(i),{api,get,ar,time,device,wa,el,save}=MT;
const lock=(f,on)=>f.querySelectorAll('button').forEach(b=>b.disabled=on);
const err=(b,e)=>{b.textContent=e?.message||e||'';b.hidden=!e;if(e)b.scrollIntoView({block:'nearest'})};
const home=()=>location.replace('./');
const askWa=(a,f)=>get('info').then(i=>{if(!i.whatsapp){a.hidden=true;return}const s=()=>a.href=wa(i.whatsapp,f());s();a.addEventListener('pointerdown',s);a.addEventListener('focus',s);a.addEventListener('click',s)},()=>{});
if($('login')){
  const change=()=>{$('login').hidden=true;$('change').hidden=false;$('c0').value=$('pw').value;($('c0').value?$('c1'):$('c0')).focus()};
  get('me').then(r=>{if(r.user)r.user.must_change?change():home()},()=>{});
  const text=()=>`السلام عليكم، نسيت كلمة المرور في نظام شرح السنة. اسم المستخدم: ${$('login-id').value.trim()||'(اكتبه هنا)'}`;askWa($('forgot'),text);
  $('f').onsubmit=async e=>{e.preventDefault();err($('e'));lock($('f'),true);
    try{const r=await api('login',{login:$('login-id').value,password:$('pw').value,remember:$('rem').checked});r.user.must_change?change():home()}
    catch(x){err($('e'),x);if(x.error==='suspended'){const a=el('a',{class:'btn sec',target:'_blank',rel:'noopener',style:'margin-top:10px'},'مراسلة الإدارة واتساب');$('e').append(el('br'),a);askWa(a,()=>`السلام عليكم، حسابي موقوف في نظام شرح السنة. اسم المستخدم: ${$('login-id').value.trim()}`)}}
    lock($('f'),false)};
  $('cf').onsubmit=async e=>{e.preventDefault();err($('ce'));lock($('cf'),true);try{await get('me');await api('password',{old:$('c0').value,password:$('c1').value,password2:$('c2').value});home()}catch(x){err($('ce'),x)}lock($('cf'),false)};
}
if($('register')){
  $('agree').onchange=()=>$('go').disabled=!$('agree').checked;$('go').disabled=!$('agree').checked;
  $('f').onsubmit=async e=>{e.preventDefault();$('eb').querySelectorAll('.sug,.mut').forEach(x=>x.remove());err($('e'));if(!$('agree').checked)return;$('go').disabled=true;
    try{const v=i=>$(i).value;await api('register',{name:v('name'),username:v('username').trim(),email:v('email').trim(),phone:v('phone'),password:v('password'),password2:v('password2'),agree:true});home()}
    catch(x){err($('e'),x);const f={username_taken:'username',email_taken:'email',phone_taken:'phone'}[x.error]||x.error;if($(f)&&f!=='e'&&f!=='agree')$(f).focus();
      if(x.suggest?.length){$('eb').append(el('span',{class:'mut'},'أسماء متاحة: '),...x.suggest.map(s=>el('button',{type:'button',class:'sug',onclick:e=>{$('username').value=s;$('eb').querySelectorAll('.sug,.mut').forEach(x=>x.remove());err($('e'));$('username').focus()}},s)))}}
    $('go').disabled=!$('agree').checked};
}
if($('account')){
  const say=(t,bad)=>{const m=$('msg');m.textContent=t;m.className=bad?'err':'okm';m.hidden=false;m.scrollIntoView({block:'center'})};
  const run=async(f,ok)=>{try{await f();if(ok)say(ok)}catch(x){if(x.error==='auth'||x.error==='must_change')location.replace('login.html');else say(x.message,1)}};
  const draw=async()=>{const a=await get('account'),u=a.user;$('account').hidden=false;$('who').textContent=`اسم المستخدم: ${u.username}`;for(const k of['name','email','phone'])$(k).value=u[k];
    $('pv').textContent=a.privacy.at?`وافقت على الشروط والإفصاح (نسخة ${a.privacy.version}) في ${time(a.privacy.at)}.`:'';
    const end=id=>()=>run(async()=>{await api('session.end',{id});await draw()},'أُنهيت الجلسة.');
    $('ses').replaceChildren(...a.sessions.map(s=>el('div',{class:'li'},el('div',{},el('b',{},device(s.ua)),el('div',{class:'mut'},`آخر نشاط ${time(s.seen)}، من الشبكة `,el('bdi',{},s.ip))),s.current?el('span',{class:'tag g'},'هذا الجهاز'):el('button',{class:'btn sec sm',onclick:end(s.id)},'إنهاء'))),
      ...a.devices.map(s=>el('div',{class:'li'},el('div',{},el('b',{},'جهاز محفوظ بخيار «تذكّرني»'),el('div',{class:'mut'},`آخر دخول ${time(s.seen)}`)),el('button',{class:'btn sec sm',onclick:end(s.id)},'إنهاء'))));
    askWa($('wadel'),()=>`السلام عليكم، أطلب حذف حسابي وبياناته من نظام شرح السنة. اسم المستخدم: ${u.username}`)};
  run(async()=>{const m=await get('me');if(!m.user||m.user.must_change)throw{error:'auth'};await draw()});
  $('pf').onsubmit=e=>{e.preventDefault();run(async()=>{await api('profile',{name:$('name').value,email:$('email').value,phone:$('phone').value});await draw()},'حُفظت بياناتك.')};
  $('cf').onsubmit=e=>{e.preventDefault();run(async()=>{await api('password',{old:$('c0').value,password:$('c1').value,password2:$('c2').value});$('cf').reset();await draw()},'تغيّرت كلمة السر، وأُنهيت الجلسات الأخرى.')};
  $('endall').onclick=()=>run(async()=>{await api('sessions.end');await draw()},'أُنهيت الجلسات الأخرى.');
  $('dlx').onclick=()=>run(async()=>{const d=await api('export');delete d.ok;save(`بياناتي ${new Date().toLocaleDateString('en-CA')}.json`,JSON.stringify(d,null,1))});
}
}
