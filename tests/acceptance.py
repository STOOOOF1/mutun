"""اختبارات القبول: تعمل على نسخة مثبتة من الصفر. الاستعمال: python3 acceptance.py http://127.0.0.1:8200 مفتاح_التثبيت ملف_backup.json"""
import sys,re,json,time,gzip,urllib.request
from playwright.sync_api import sync_playwright
B,KEY,BK=sys.argv[1:4]; res=[]; sec=''
def S(t):
    global sec; sec=t; print('\n##',t)
def ck(n,v,x=''):
    res.append((sec,n,bool(v))); print(('  ok   ' if v else '  FAIL ')+n,x if not v or x else '')
ADM=dict(name='المدير',username='mustafa',email='admin@example.com',phone='0500000001',password='Admin-pass-1')
def stu(i,**k): return {**dict(name=f'طالب {i}',username=f'talib{i}',email=f't{i}@example.com',phone=f'05100000{i:02d}',password='student-pass',password2='student-pass',agree=True),**k}
with sync_playwright() as p:
    br=p.chromium.launch(executable_path='/usr/bin/google-chrome'); errs=[]
    def ctx(w=1200,h=800,**k):
        c=br.new_context(viewport={'width':w,'height':h},accept_downloads=True,**k); c.on('weberror',lambda e:errs.append(str(e.error)[:200])); return c
    def page(c,u): g=c.new_page(); g.on('console',lambda m:errs.append(m.text[:200]) if m.type=='error' and 'Failed to load resource' not in m.text else None); g.goto(B+u); return g
    def call(g,a,d=None,get=False,hdr=True):
        return g.evaluate("""async([a,d,get])=>{try{await MT.get('me');return await (get?MT.get(a,d||{}):MT.api(a,d||{}))}catch(e){return{ok:false,error:e.error,message:e.message,suggest:e.suggest}}}""",[a,d,get])
    def ready(g): g.wait_for_function("()=>document.querySelector('.tiptap')?.contentEditable==='true'",timeout=15000)
    def st(g,t='متزامن',ms=15000):
        try: g.wait_for_function("t=>document.querySelector('#st').textContent.includes(t)",arg=t,timeout=ms); return True
        except Exception: return False
    def ty(g,t): g.evaluate("t=>__t.ed.commands.insertContentAt(__t.ed.state.doc.content.size,{type:'paragraph',content:[{type:'text',text:t}]})",t)
    txt=lambda g:g.evaluate("__t.ed.getText()")
    opts=lambda g:g.eval_on_selector_all('#notes option','e=>e.map(x=>x.textContent)')
    def login(g,u,pw,rem=False):
        g.goto(B+'/system/login.html'); g.fill('#login-id',u); g.fill('#pw',pw)
        if rem: g.check('#rem')
        g.click('#f .btn')

    S('9أ. التثبيت من الصفر')
    c0=ctx(); g=page(c0,'/install.php')
    def inst(key):
        for k,v in dict(ADM,password2=ADM['password'],key=key).items(): g.fill(f'[name={k}]',v)
        g.set_input_files('[name=notes]',BK); g.click('button.btn'); g.wait_for_load_state()
    inst('wrong-key-wrong-key'); ck('مفتاح خاطئ يُرفض','غير صحيح' in g.inner_text('main'))
    inst(KEY); ck('التثبيت واستيراد ثلاثة تعليقات','3 تعليقات' in g.inner_text('main'),g.inner_text('main')[:80].replace('\n',' '))
    r=c0.request.get(B+'/install.php'); ck('صفحة التثبيت مقفلة بعده',r.status in(403,404) ,r.status)

    S('1. التسجيل')
    a=ctx(); g=page(a,'/system/register.html')
    ck('زر التسجيل معطل دون موافقة',g.is_disabled('#go')); ck('نص المراجعة ظاهر عند الموافقة','جميع التعليقات التي تكتبها في النظام تخضع لمراجعة الإدارة' in g.inner_text('.agree'))
    for n,x,e in [('بلا بريد',dict(email=''),'email'),('بلا جوال',dict(phone=''),'phone'),('بلا موافقة',dict(agree=False),'agree'),('كلمة سر قصيرة',dict(password='1234567',password2='1234567'),'password'),('كلمتان مختلفتان',dict(password2='x'),'password2'),('اسم مستخدم فيه مسافة',dict(username='a b c'),'username'),('جوال ناقص',dict(phone='05123'),'phone')]:
        r=call(g,'register',stu(1,**x)); ck('يُرفض: '+n,r.get('error')==e,r)
    for k,v in stu(1).items():
        if k!='agree': g.fill('#'+k,v)
    g.check('#agree'); g.click('#go'); g.wait_for_url('**/system/'); ready(g); ck('تسجيل صحيح يفتح النظام',st(g)); g1=g
    b=ctx(); g=page(b,'/system/register.html')
    r=call(g,'register',stu(2,username='TALIB1')); ck('اسم مكرر بحروف كبيرة، مع بدائل',r['error']=='username_taken' and len(r['suggest'])>1,r.get('suggest'))
    ck('بريد مكرر بحروف كبيرة',call(g,'register',stu(2,email='T1@Example.com'))['error']=='email_taken')
    for f in ['0510000001','966510000001','+966510000001','00966 51 000 0001','٠٥١٠٠٠٠٠٠١']: ck('جوال مكرر بصيغة '+f,call(g,'register',stu(2,phone=f)).get('error')=='phone_taken')
    r=call(g,'register',stu(2,phone='+201001234567')); ck('رقم دولي مقبول',r['ok'] and r['user']['phone']=='+201001234567',r); g.goto(B+'/system/'); ready(g); g2=g

    S('8. تعليقات المدير له وحده')
    m=ctx(); gm=page(m,'/system/login.html'); login(gm,'mustafa',ADM['password']); gm.wait_for_url('**/system/'); ready(gm); st(gm)
    ck('ثلاثة تعليقات في حساب المدير',len(opts(gm))==3,opts(gm)); ck('لا تظهر لطالب جديد',opts(g2)==['ملف جديد'],opts(g2)); ck('محتواها كامل',len(txt(gm))>5000,len(txt(gm)))

    S('2. الدخول والجلسات')
    c=ctx(); g=page(c,'/system/login.html')
    for n,u in [('باسم المستخدم','Talib1'),('بالبريد','T1@example.com'),('بالجوال','+966510000001'),('بالجوال المحلي','0510000001')]:
        r=call(g,'login',dict(login=u,password='student-pass')); ck(n,r['ok']); call(g,'logout')
    x=call(g,'login',dict(login='talib1',password='bad')); y=call(g,'login',dict(login='nobody_here',password='bad')); ck('الرسالة نفسها لحساب موجود وغير موجود',x['message']==y['message'],x['message'])
    r=None
    for i in range(6): r=call(g,'login',dict(login='talib1',password='bad'))
    ck('الحد بعد المحاولات الفاشلة',r['error']=='wait',r['message']); ck('الحد يشمل صيغة أخرى للحساب نفسه',call(g,'login',dict(login='0510000001',password='student-pass'))['error']=='wait')
    login(g,'talib2','student-pass',True); g.wait_for_url('**/system/'); ready(g); g.reload(); ready(g); ck('تبقى الجلسة بعد التحديث',st(g))
    g.goto('about:blank'); old=[k for k in c.cookies() if k['name']=='mutun_r'][0]; c.clear_cookies(name='mutun_s'); g.goto(B+'/system/'); ready(g); ck('«تذكرني» يعيد الدخول',st(g))
    new=[k for k in c.cookies() if k['name']=='mutun_r'][0]; ck('رمزها يتغير بعد الاستعمال',old['value']!=new['value']); ck('الكوكيز محمية',all(k['httpOnly'] and k['sameSite']=='Lax' for k in c.cookies()))
    r=c.request.post(B+'/api/index.php?a=profile',data={'name':'x'},headers={'X-Mutun':'1'}); ck('طلب بلا رمز CSRF يُرفض',r.status==403,r.status)
    r=c.request.post(B+'/api/index.php?a=profile',form={'name':'x'}); ck('طلب نموذج من موقع آخر يُرفض',r.status==403,r.status)
    g.click('#bme'); g.click('#mout'); g.wait_for_url('**/login.html'); ck('الخروج يلغي الجلسة و«تذكرني»',not c.cookies() and call(g,'me',get=True)['user'] is None)
    ck('الخروج يزيل ما رُفع من الجهاز',g.evaluate("Object.keys(localStorage).filter(k=>k.startsWith('shs:n:')).length")==0)

    S('3. خصوصية التعليقات والمزامنة')
    g1.fill('#title','فوائد الأول'); ty(g1,'سطر من الجهاز الأول'); time.sleep(.3); ck('حُفظ وتزامن',st(g1))
    ck('طالب آخر لا يراه',call(g2,'notes.pull',{'since':0},True)['notes']==[]); 
    a2=ctx(390,780,has_touch=True,is_mobile=True); a2.add_cookies(a.cookies()); h=page(a2,'/system/'); ready(h); st(h); ck('ظهر في جهاز ثانٍ','سطر من الجهاز الأول' in txt(h)); ck('لا تمرير أفقي على الجوال',h.evaluate('document.documentElement.scrollWidth<=innerWidth'))
    h.screenshot(path='/tmp/mt/s-phone.png')
    h.wait_for_timeout(1500); a2.set_offline(True); ty(h,'كتبت دون إنترنت'); h.wait_for_timeout(2500); ck('دون إنترنت: محفوظ في الجهاز',st(h,'في الجهاز',2000),h.inner_text('#st'))
    h.reload(); ready(h); ck('تفتح الصفحة دون إنترنت وفيها ما كُتب','كتبت دون إنترنت' in txt(h)); ck('لم يصل بعد','دون إنترنت' not in json.dumps(call(g1,'notes.pull',{'since':0},True),ensure_ascii=False))
    a2.set_offline(False); ck('رُفع عند عودة الاتصال',st(h,'متزامن',25000)); g1.evaluate("dispatchEvent(new Event('online'))"); g1.wait_for_timeout(2500); ck('وصل إلى الجهاز الأول','كتبت دون إنترنت' in txt(g1))
    a2.set_offline(True); ty(h,'تعديل الثاني'); h.wait_for_timeout(500); ty(g1,'تعديل الأول'); g1.wait_for_timeout(300); st(g1); g1.wait_for_timeout(2500); a2.set_offline(False); st(h,'متزامن',25000); h.wait_for_timeout(1500)
    al=json.dumps(call(g1,'notes.pull',{'since':0},True),ensure_ascii=False); ck('عند التعارض تبقى النسختان','تعديل الثاني' in al and 'تعديل الأول' in al and 'نسخة هذا الجهاز' in al)
    n0=len(call(g1,'notes.pull',{'since':0},True)['notes'])
    for i in range(10): ty(g1,'سرعة %d'%i); g1.wait_for_timeout(350)
    g1.wait_for_timeout(300); st(g1); g1.wait_for_timeout(2000); ck('الكتابة السريعة لا تنشئ نسخًا',len(call(g1,'notes.pull',{'since':0},True)['notes'])==n0)
    k=len(opts(g1)); g1.click('#del'); g1.wait_for_timeout(9500); h.evaluate("dispatchEvent(new Event('online'))"); h.wait_for_timeout(2500); ck('الحذف يصل إلى الجهاز الآخر',len(opts(h))==k-1,(k,len(opts(h))))
    j=ctx(); q=page(j,'/system/login.html'); q.evaluate("localStorage.setItem('shs:n:local:old1',JSON.stringify({id:'old1',title:'تعليق قديم',body:'{\"type\":\"doc\",\"content\":[{\"type\":\"paragraph\",\"content\":[{\"type\":\"text\",\"text\":\"قديم\"}]}]}',updated:5}))")
    call(q,'register',stu(3)); q.goto(B+'/system/'); ready(q); q.wait_for_selector('#askd[open]'); q.click('text=تركها في الجهاز'); q.wait_for_timeout(500); ck('التعليقات القديمة: تركها لا يحذفها',q.evaluate("!!localStorage['shs:n:local:old1']") and 'تعليق قديم' not in str(opts(q)))
    q.click('#bme'); q.click('#mguest'); q.click('text=دمجها في حسابي'); q.wait_for_timeout(500); ck('ودمجها ينقلها إلى الحساب',st(q) and any('تعليق قديم' in o for o in opts(q)))

    S('4. نسيان كلمة السر')
    r=ctx(); g=page(r,'/system/login.html'); g.fill('#login-id','talib3'); g.wait_for_timeout(600); g.focus('#forgot'); u=urllib.request.unquote(g.get_attribute('#forgot','href')); ck('زر واتساب فيه اسم المستخدم','wa.me/966500000000' in u and 'talib3' in u,u)
    ga=page(m,'/admin/'); ga.wait_for_selector('.st'); ids={s['username']:s['id'] for s in call(ga,'admin.students',{},True)['students']}
    ga.goto(B+f"/admin/#student-{ids['talib3']}"); ga.click('text=كلمة سر مؤقتة'); ga.click('dialog .go'); ga.wait_for_selector('.pw'); tmp=ga.inner_text('.pw'); w=urllib.request.unquote(ga.get_attribute('dialog a.btn','href')); ck('كلمة مؤقتة تظهر للمدير مع رسالة واتساب',len(tmp)==10 and tmp in w and '966510000003' in w)
    ck('الجلسات القديمة بطلت',call(q,'me',get=True)['user'] is None); q.evaluate("dispatchEvent(new Event('online'))"); ck('الكتابة في الجلسة المنتهية تبقى في الجهاز',st(q,'سجّل الدخول',8000))
    login(g,'talib3','student-pass'); g.wait_for_selector('#e:not([hidden])'); ck('القديمة لا تعمل','غير صحيحة' in g.inner_text('#e'))
    login(g,'talib3',tmp); g.wait_for_selector('#change:not([hidden])'); ck('يُجبر على التغيير',call(g,'notes.pull',{'since':0},True).get('error')=='must_change')
    g.fill('#c1','new-pass-123'); g.fill('#c2','new-pass-123'); g.click('#cf .btn'); g.wait_for_url('**/system/'); ready(g); ck('يدخل بعد التغيير وتعليقاته موجودة',st(g) and any('تعليق قديم' in o for o in opts(g)))

    S('5. الكتب والاعتماد')
    bookf={'name':'k.md','mimeType':'text/markdown','buffer':'---\ntitle: مختصر تجريبي\nauthor: مؤلف\nsource: طبعة أولى\n---\n[ص 1]\n## باب\nنص الكتاب التجريبي <img src=x onerror=window.bad=1> كامل هنا.\n[ص 2]\nتتمة النص.'.encode()}
    def attach(g,note,title=None):
        g.click('#lib'); g.click('#na'); g.set_input_files('#if',bookf); g.wait_for_selector('#rep:not([hidden])')
        if title: g.fill('#rt',title)
        g.fill('#rn',note); g.click('#sv'); g.wait_for_timeout(400)
    attach(g1,''); ck('لا يُرسل دون ملاحظة','ملاحظتك' in g1.inner_text('#ie2')); g1.fill('#rn','من مكتبة المسجد، وأرجو اعتماده للدرس'); g1.click('#sv'); g1.wait_for_timeout(2000)
    ck('ويرفضه الخادم أيضًا دونها',call(g1,'books.save',dict(id='bxxxx1',title='ا',source='م',note='',text='نص'))['error']=='note')
    ck('صاحبه يقرؤه','نص الكتاب التجريبي' in g1.inner_text('#book')); bid=[x for x in call(g1,'books.list',{},True)['books']][0]; ck('حالته قيد المراجعة',bid['status']=='pending')
    ck('لا يظهر لطالب آخر',call(g2,'books.list',{},True)['books']==[] and call(g2,'books.text',{'id':bid['id']},True)['error']=='gone')
    attach(g1,'كتاب ثانٍ للتجربة والرفض','كتاب للرفض'); g1.wait_for_timeout(2000)
    ga.goto(B+'/admin/#books'); ga.wait_for_selector('.it'); t=ga.inner_text('main'); ck('المدير يرى الملاحظة وبيانات الطالب','من مكتبة المسجد' in t and '+966510000001' in t); ga.screenshot(path='/tmp/mt/s-books.png')
    it=ga.locator('.it',has_text='مختصر تجريبي'); it.locator('text=قراءة النص كاملًا').click(); ga.wait_for_selector('dialog .rd'); ck('ويقرأ النص كاملًا','تتمة النص' in ga.inner_text('dialog .rd') and not ga.evaluate('window.bad')); ga.click('dialog >> text=اعتماد'); ga.click('dialog .go'); ga.wait_for_timeout(1200)
    it=ga.locator('.it',has_text='كتاب للرفض').first; it.locator('button:text-is("رفض")').click(); ga.fill('dialog textarea','النص ناقص، أكمل الصفحات'); ga.click('dialog .go'); ga.wait_for_timeout(1200)
    l=call(g2,'books.list',{},True)['books']; ck('المعتمد يظهر للآخرين منسوبًا إلى رافعه',len(l)==1 and l[0]['owner']=='طالب 1' and 'note' not in l[0])
    g2.evaluate("dispatchEvent(new Event('online'))"); g2.wait_for_timeout(1500); g2.click('#lib'); g2.click('#shelf >> text=مختصر تجريبي'); g2.wait_for_timeout(1500); ck('ويفتحه طالب آخر دون تنفيذ كود','نص الكتاب التجريبي' in g2.inner_text('#book') and not g2.evaluate('window.bad'))
    g1.evaluate("dispatchEvent(new Event('online'))"); g1.wait_for_timeout(1500); g1.click('#lib'); t=g1.inner_text('#shelf'); ck('سبب الرفض يصل إلى الطالب','أكمل الصفحات' in t and 'لم يُعتمد' in t); g1.screenshot(path='/tmp/mt/s-shelf.png')
    ck('صاحب الكتاب لا يعدل المعتمد',call(g1,'books.save',dict(id=bid['id'],title='ا',source='م',note='ملاحظة طويلة كافية',text='نص آخر'))['error']=='locked')
    g1.click('[aria-label="تعديل كتاب كتاب للرفض"]'); g1.wait_for_selector('#rep:not([hidden])'); g1.fill('#rn','أكملت الصفحات الناقصة وأعيد التقديم'); g1.click('#sv'); g1.wait_for_timeout(2000); ck('يعدل المرفوض ويعيد تقديمه',any(x['status']=='pending' and x['version']==2 for x in call(g1,'books.list',{},True)['books']))
    call(ga,'admin.book',dict(id=bid['id'],version=1,status='disabled')); ck('الإيقاف يخفيه عن الآخرين',call(g2,'books.list',{},True)['books']==[])
    ck('كتاب بمحتوى ثنائي يُرفض',call(g1,'books.save',dict(id='bxxxx2',title='ا',source='م',note='ملاحظة طويلة كافية',text='GIF\x00\x01'))['error']=='book')

    S('6. ملاحظة للإدارة')
    g2.click('#toc'); g2.keyboard.press('Escape'); g2.click('#bmsg'); g2.fill('#mb','في هذا الموضع خطأ <b>طباعي</b>'); g2.click('#mf .btn'); g2.wait_for_timeout(1500)
    ga.goto(B+'/admin/#messages'); ga.wait_for_selector('.it'); t=ga.inner_text('main'); ck('تصل مرتبطة بالكتاب وموضعه','<b>طباعي</b>' in t and re.search(r'(مختصر تجريبي|شرح السنة)، ص',t)); 
    ga.locator('.it',has_text='طباعي').locator('text=رد').first.click(); ga.fill('dialog textarea','شكرًا، صُحح الموضع'); ga.click('dialog .go'); ga.wait_for_timeout(1000); g2.reload(); ready(g2); st(g2); g2.click('#bmsg'); g2.wait_for_timeout(1200); ck('الرد يصل إلى الطالب','صُحح الموضع' in g2.inner_text('#ml')); g2.click('#mx')

    S('7. لوحة المدير')
    ga.goto(B+'/admin/#overview'); ga.wait_for_selector('.st'); ga.wait_for_timeout(500); ga.screenshot(path='/tmp/mt/s-over.png'); o=call(ga,'admin.overview',{},True); ck('الإحصاءات صحيحة',o['students']==3 and o['new_day']==3 and o['db_bytes']>0 and len(o['days'])==30 and o['days'][-1]['n']>10); ck('تنبيه غياب النسخة الاحتياطية','لم تُؤخذ' in ga.inner_text('main'))
    for s in ['طالب 2','TALIB2','t2@ex','+20100']: ck('بحث: '+s,[x['username'] for x in call(ga,'admin.students',{'q':s},True)['students']]==['talib2'])
    e=call(ga,'admin.events',{'uid':ids['talib1']},True); ty_={x['type'] for x in e['events']}; ck('سجل الاستخدام فيه الأحداث',{'register','login','login_fail','logout','note_create','note_update','note_delete','book_submit','open_app'}<=ty_,ty_)
    ck('تصفية السجل بالنوع والمدة',call(ga,'admin.events',{'type':'login_fail'},True)['total']>=6 and call(ga,'admin.events',{'to':'2020-01-01'},True)['total']==0)
    ga.goto(B+'/admin/#events'); ga.wait_for_selector('table'); ga.screenshot(path='/tmp/mt/s-events.png')
    with ga.expect_download() as dl: ga.click('text=تصدير CSV')
    cs=open(dl.value.path(),encoding='utf-8-sig').read(); ck('تصدير CSV','talib1' in cs and cs.startswith('الوقت'))
    ga.goto(B+f"/admin/#student-{ids['talib1']}"); ga.wait_for_selector('text=مراجعة >> nth=0'); ga.wait_for_timeout(500); ga.screenshot(path='/tmp/mt/s-student.png',full_page=True); ga.locator('td button:text-is("مراجعة")').first.click(); ga.wait_for_selector('dialog .rd'); ck('مراجعة تعليق طالب',len(ga.inner_text('dialog .rd'))>10); ck('وتُسجل في سجل الإجراءات',any(x['action']=='note_view' for x in call(ga,'admin.log',{},True)['log'])); ga.click('dialog >> text=إغلاق')
    for act in ['admin.overview','admin.students','admin.student','admin.events','admin.books','admin.log']: 
        if call(g1,act,{'id':ids['talib2']},True).get('error')!='forbidden': ck('طالب ممنوع من '+act,False)
    ck('الطالب ممنوع من اللوحة وواجهاتها',call(g1,'admin.reset',{'id':ids['talib2']})['error']=='forbidden' and 'system' in page(a,'/admin/').url)
    call(ga,'admin.status',{'id':ids['talib2'],'status':'suspended','reason':'تجربة'}); ck('الإيقاف ينهي الجلسة',call(g2,'me',get=True)['user'] is None); x=ctx(); g=page(x,'/system/login.html'); login(g,'talib2','student-pass'); g.wait_for_selector('#e a[href]'); ck('الموقوف لا يدخل، وتظهر له مراسلة الإدارة','موقوف' in g.inner_text('#e')); call(ga,'admin.status',{'id':ids['talib2'],'status':'active'}); ck('ويدخل بعد التفعيل',call(g,'login',dict(login='talib2',password='student-pass'))['ok'])
    ck('النسخة تتطلب كلمة سر المدير',call(ga,'admin.backup',{'password':'x'}).get('error')=='password')
    ga.goto(B+'/admin/#backup'); ga.click('main .btn'); ga.fill('dialog input',ADM['password'])
    with ga.expect_download() as dl: ga.click('dialog .go')
    sql=gzip.open(dl.value.path()).read().decode(); open('/tmp/mt/backup.sql','w').write(sql); ck('النسخة الاحتياطية كاملة','INSERT INTO notes' in sql and 'مختصر تجريبي' in sql and 'INSERT INTO sessions' not in sql,len(sql))
    call(ga,'admin.edit',dict(id=ids['talib3'],name='اسم معدل',username='talib3',email='t3@example.com',phone='0510000033')); r=call(ga,'admin.delete',dict(id=ids['talib3'],confirm='x')); ck('الحذف يتطلب تأكيدًا',r['error']=='confirm')
    ck('حذف حساب',call(ga,'admin.delete',dict(id=ids['talib3'],confirm='talib3'))['ok'] and call(ga,'admin.student',{'id':ids['talib3']},True)['error']=='gone')

    S('صفحة حسابي')
    g=page(a,'/system/account.html'); g.wait_for_selector('#ses .li'); g.screenshot(path='/tmp/mt/s-acc.png',full_page=True); g.fill('#phone','0510000001'); g.fill('#name','طالب أول'); g.click('#pf .btn'); g.wait_for_selector('.okm'); ck('تعديل البيانات',call(g,'account',{},True)['user']['name']=='طالب أول')
    with g.expect_download() as dl: g.click('#dlx')
    d=json.load(open(dl.value.path())); ck('تنزيل بياناتي','notes' in d and d['account']['username']=='talib1' and 'pass' not in json.dumps(d['account'])); 
    g=page(ctx(390,800),'/system/register.html'); g.screenshot(path='/tmp/mt/s-reg.png',full_page=True); g=page(ctx(390,800),'/system/privacy.php'); g.screenshot(path='/tmp/mt/s-priv.png',full_page=True)
    g1.goto(B+'/system/'); ready(g1); g1.wait_for_timeout(800); g1.screenshot(path='/tmp/mt/s-desk.png')
    ck('لا أخطاء في المتصفح',not errs,errs[:6]); br.close()
bad=[r for r in res if not r[2]]; print(f'\nالمجموع {len(res)}، نجح {len(res)-len(bad)}، فشل {len(bad)}'); json.dump(res,open('/tmp/mt/results.json','w'),ensure_ascii=False); sys.exit(bool(bad))
