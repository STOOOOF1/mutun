<?php
declare(strict_types=1);
require __DIR__ . '/../lib.php';
$fail = 0; $pass = 0;
function check(string $name, bool $cond): void { global $fail,$pass; if ($cond) { $pass++; echo "✓ $name\n"; } else { $fail++; echo "✗ $name\n"; } }
$file = tempnam(sys_get_temp_dir(), 'jly-test-') . '.json';
$store = new JsonStore($file);
$cfg = ['admin_whatsapp' => '966500000000'];
$state = fn(array $verses, array $notes = []) => ['schemaVersion'=>1,'poemVersion'=>POEM_VERSION,
    'profile'=>['name'=>'طالب','createdAt'=>'2026-01-01T00:00:00Z'],'settings'=>[],'exclusions'=>['weekdays'=>[5],'dates'=>[],'ranges'=>[]],
    'plan'=>null,'verses'=>$verses,'events'=>[],'notes'=>$notes,'last'=>null];

// تسجيل صحيح (جوال بصيغة محلية، بريد اختياري غائب)
[$s,$b,$cookie] = handle($store,$cfg,'register','POST',['username'=>'abu_wateen','fullName'=>'مصطفى الزراق','phone'=>'0500000001','password'=>'secret123'],null,null,'1.1.1.1');
check('تسجيل ناجح 201', $s === 201 && $b['ok'] && $cookie);
check('الجوال طُبّع دوليًا', ($b['user']['phone'] ?? '') === '+966500000001');
$csrf = $b['csrf'];
// رفض المكرر والناقص
[$s] = handle($store,$cfg,'register','POST',['username'=>'abu_wateen','fullName'=>'آخر','phone'=>'0500000002','password'=>'secret123'],null,null,'1.1.1.1');
check('رفض اسم مستخدم مكرر', $s === 409);
[$s] = handle($store,$cfg,'register','POST',['username'=>'other','fullName'=>'آخر','phone'=>'+966500000001','password'=>'secret123'],null,null,'1.1.1.1');
check('رفض جوال مكرر', $s === 409);
[$s] = handle($store,$cfg,'register','POST',['username'=>'x','fullName'=>'','phone'=>'123','password'=>'short'],null,null,'1.1.1.1');
check('رفض بيانات ناقصة', $s === 422);
// مزامنة أولى: تقدم محلي يُرفع
$local = $state(['v001'=>['st'=>2,'at'=>'2026-01-02'],'v002'=>['st'=>1]], [['id'=>'n1','target'=>['type'=>'verse','key'=>'v001'],'text'=>'فائدة','createdAt'=>'2026-01-02T00:00:00Z','updatedAt'=>'2026-01-02T00:00:00Z']]);
[$s,$b] = handle($store,$cfg,'sync','POST',['state'=>$local],$cookie,$csrf,'1.1.1.1');
check('مزامنة أولى تحفظ التقدم', $s === 200 && $b['rev'] === 1 && $b['state']['verses']['v001']['st'] === 2);
// CSRF مفقود يرفض
[$s] = handle($store,$cfg,'sync','POST',['state'=>$local],$cookie,null,'1.1.1.1');
check('رفض مزامنة بلا CSRF', $s === 403);
// جهاز ثانٍ: دخول بالجوال، تقدم مختلف، دمج لا يمحو
[$s,$b2,$cookie2] = handle($store,$cfg,'login','POST',['identifier'=>'0500000001','password'=>'secret123'],null,null,'2.2.2.2');
check('دخول برقم الجوال', $s === 200 && $cookie2);
$other = $state(['v002'=>['st'=>3,'mAt'=>'2026-01-03','rv'=>2,'lastRv'=>'2026-01-03'],'v003'=>['st'=>2,'weak'=>true]]);
[$s,$b] = handle($store,$cfg,'sync','POST',['state'=>$other],$cookie2,$b2['csrf'],'2.2.2.2');
check('دمج جهازين: لا تقدم يُمحى', $s === 200
    && $b['state']['verses']['v001']['st'] === 2
    && $b['state']['verses']['v002']['st'] === 3 && $b['state']['verses']['v002']['rv'] === 2
    && $b['state']['verses']['v003']['st'] === 2 && !empty($b['state']['verses']['v003']['weak'])
    && count($b['state']['notes']) === 1);
// حالة ببصمة خاطئة ترفض
$bad = $local; $bad['poemVersion'] = 'x';
[$s] = handle($store,$cfg,'sync','POST',['state'=>$bad],$cookie,$csrf,'1.1.1.1');
check('رفض بصمة منظومة مختلفة', $s === 422);
// طالب آخر لا يرى بيانات الأول
[$s,$b3,$cookie3] = handle($store,$cfg,'register','POST',['username'=>'student2','fullName'=>'طالب ثانٍ','phone'=>'0500000009','email'=>'a@b.co','password'=>'secret456'],null,null,'3.3.3.3');
[$s,$b] = handle($store,$cfg,'sync','GET',[],$cookie3,$b3['csrf'],'3.3.3.3');
check('عزل بيانات الطلاب', $s === 200 && $b['state'] === null);
// دخول خاطئ وحد المحاولات
for ($i=0;$i<10;$i++) handle($store,$cfg,'login','POST',['identifier'=>'abu_wateen','password'=>'wrong'],null,null,'9.9.9.9');
[$s] = handle($store,$cfg,'login','POST',['identifier'=>'abu_wateen','password'=>'secret123'],null,null,'9.9.9.9');
check('حد محاولات الدخول', $s === 429);
// كلمة مؤقتة من المدير وإجبار التغيير
$u = $store->findUserBy('username','abu_wateen');
$store->updateUser((int)$u['id'], ['pass_hash'=>password_hash('temp12345', PASSWORD_ARGON2ID),'must_change'=>1]);
$store->deleteUserSessions((int)$u['id']);
[$s,$b4,$cookie4] = handle($store,$cfg,'login','POST',['identifier'=>'abu_wateen','password'=>'temp12345'],null,null,'4.4.4.4');
check('دخول بالكلمة المؤقتة مع علم الإجبار', $s === 200 && $b4['user']['mustChange'] === true);
[$s] = handle($store,$cfg,'sync','GET',[],$cookie4,$b4['csrf'],'4.4.4.4');
check('منع المزامنة قبل تغيير المؤقتة', $s === 403);
[$s,$b5,$cookie5] = handle($store,$cfg,'change-password','POST',['current'=>'temp12345','new'=>'newsecret99'],$cookie4,$b4['csrf'],'4.4.4.4');
check('تغيير الكلمة يرفع الإجبار', $s === 200 && $b5['user']['mustChange'] === false && $cookie5);
// نسيان كلمة السر: رابط واتساب
[$s,$b] = handle($store,$cfg,'forgot-info','GET',[],null,null,'1.1.1.1');
check('رابط واتساب للإدارة', $s === 200 && str_contains((string)$b['whatsapp'], 'wa.me/966500000000'));
// خروج
[$s,$b,$c] = handle($store,$cfg,'logout','POST',[],$cookie5,$b5['csrf'],'4.4.4.4');
[$s,$b] = handle($store,$cfg,'me','GET',[],$cookie5,null,'4.4.4.4');
check('الخروج ينهي الجلسة', $b['user'] === null);
@unlink($file);
echo "\n$pass ناجح، $fail فاشل\n";
exit($fail ? 1 : 0);
