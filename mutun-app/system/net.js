/* الاتصال بالخادم وأدوات مشتركة بين كل الصفحات */
window.MT=(()=>{
  let csrf='';
  const base=new URL('../api/',document.currentScript.src).href;
  async function api(a,data,{get=false,ms=30000,raw=false}={}){
    const c=new AbortController(),t=setTimeout(()=>c.abort(),ms);let r;
    const u=new URL(base+'index.php');u.searchParams.set('a',a);if(get)for(const k in data||{})u.searchParams.set(k,data[k]);
    try{
      r=await fetch(u,{method:get?'GET':'POST',credentials:'same-origin',cache:'no-store',signal:c.signal,headers:get?{}:{'Content-Type':'application/json','X-Mutun':'1','X-CSRF':csrf},body:get?undefined:JSON.stringify(data||{})});
      if(raw&&r.ok)return await r.blob();
      const j=await r.json();if(!j.ok)throw Object.assign(new Error(j.message),j,{http:r.status});
      if(j.csrf)csrf=j.csrf;return j;
    }catch(e){if(e.error)throw e;throw Object.assign(new Error('تعذّر الاتصال. تحقق من الإنترنت ثم حاول مرة أخرى.'),{error:'net'})}
    finally{clearTimeout(t)}
  }
  const get=(a,d,o)=>api(a,d,{...o,get:true});
  const ar=n=>Number(n).toLocaleString('ar-SA-u-nu-arab');
  const time=s=>{if(!s)return'—';const d=new Date(s.replace(' ','T')+'Z');return d.toLocaleString('ar-SA-u-ca-gregory-nu-arab',{day:'numeric',month:'short',year:'numeric',hour:'numeric',minute:'2-digit'})};
  const device=u=>{u=u||'';const os=/iPhone/.test(u)?'آيفون':/iPad/.test(u)?'آيباد':/Android/.test(u)?(/Mobile/.test(u)?'جوال أندرويد':'جهاز لوحي أندرويد'):/Windows/.test(u)?'ويندوز':/Mac OS/.test(u)?'ماك':/Linux/.test(u)?'لينكس':'جهاز غير معروف';
    const b=/Edg\//.test(u)?'إيدج':/OPR\//.test(u)?'أوبرا':/SamsungBrowser/.test(u)?'متصفح سامسونج':/Firefox|FxiOS/.test(u)?'فايرفوكس':/Chrome|CriOS/.test(u)?'كروم':/Safari/.test(u)?'سفاري':'';return b?`${os}، ${b}`:os};
  const wa=(num,text)=>`https://wa.me/${String(num).replace(/\D/g,'')}?text=${encodeURIComponent(text)}`;
  const el=(t,p={},...k)=>{const e=document.createElement(t);for(const n in p){if(n==='class')e.className=p[n];else if(n.startsWith('on'))e[n]=p[n];else if(p[n]===true)e.setAttribute(n,'');else if(p[n]!==false&&p[n]!=null)e.setAttribute(n,p[n])}e.append(...k.flat().filter(x=>x!=null&&x!==false));return e};
  const save=(name,data,type='application/json')=>{const a=el('a',{download:name});a.href=URL.createObjectURL(data instanceof Blob?data:new Blob([data],{type}));document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(a.href),30000)};
  return{api,get,ar,time,device,wa,el,save};
})();
