"""اختبار النقل: نسخة منقولة إلى نطاق ومجلد وقاعدة مختلفة بلا تعديل كود. الاستعمال: python3 migrate.py http://127.0.0.1:8300/nizam"""
import sys,json
from playwright.sync_api import sync_playwright
B=sys.argv[1]; ok=True
def ck(n,v,x=''):
    global ok; ok&=bool(v); print('  ok   ' if v else '  FAIL ',n,x)
with sync_playwright() as p:
    b=p.chromium.launch(executable_path='/usr/bin/google-chrome'); c=b.new_context(); g=c.new_page(); er=[]; g.on('pageerror',lambda e:er.append(str(e)))
    g.goto(B+'/'); g.wait_for_url('**/login.html'); g.fill('#login-id','mustafa'); g.fill('#pw','Admin-pass-1'); g.click('#f .btn'); g.wait_for_url('**/system/'); g.wait_for_function("()=>document.querySelector('#st').textContent.includes('متزامن')")
    ck('دخول المدير بكلمة سره السابقة، وتعليقاته الثلاثة',g.locator('#notes option').count()==3)
    g.goto(B+'/admin/'); g.wait_for_selector('.st'); o=g.evaluate("MT.get('admin.overview')"); ck('الطلاب والكتب والسجل انتقلت',o['students']==3 and o['books']==2 and o['days'][-1]['n']>10)
    bk=g.evaluate("MT.get('admin.books')")['books'][0]; ck('نص الكتاب سليم','تتمة النص' in g.evaluate("i=>MT.get('books.text',{id:i})",bk['id'])['text'])
    ck('كوكيز محصورة في مجلد النظام',all(k['path']=='/nizam/' for k in c.cookies()),{k['path'] for k in c.cookies()})
    r=c.request.get(B+'/private/config.php'); ck('ملف الإعدادات محمي',r.status==403); ck('لا أخطاء',not er,er); b.close()
sys.exit(not ok)
