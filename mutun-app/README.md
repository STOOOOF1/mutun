# نظام متون: القراءة والتدوين بحسابات

واجهة القارئ والمحرر، مع حسابات للطلاب ومزامنة بين الأجهزة ولوحة للإدارة. ارفع محتوى هذا المجلد كما هو إلى أي استضافة PHP.

## المتطلبات

- PHP 8.2 فأحدث، مع `pdo_mysql` و`mbstring` و`zlib`.
- MySQL 8 أو MariaDB 10.4 فأحدث.
- شهادة SSL على النطاق.
- في إعدادات PHP: `post_max_size` و`upload_max_filesize` بقيمة 12M فأكثر، وفي MySQL ‏`max_allowed_packet` بقيمة 16M فأكثر.

## التثبيت

1. أنشئ قاعدة بيانات فارغة بترميز `utf8mb4`، ومستخدمًا له صلاحياتها كاملة.
2. وجّه النطاق الفرعي إلى مجلد على الاستضافة، وفعّل شهادة SSL.
3. ارفع محتوى المجلد `mutun-app` إليه، ومعه الملفات المخفية (`.htaccess`).
4. انسخ `private/config.sample.php` باسم `private/config.php`، واملأ بيانات القاعدة، و`install_key` (عبارة عشوائية من 16 حرفًا فأكثر)، و`site_url`، و`admin_whatsapp`، و`server_place`.
5. اجعل `private/storage` قابلًا للكتابة من PHP (صلاحية 750 أو 770)، و`private/config.php` بصلاحية 640 أو 600.
6. افتح `https://نطاقك/install.php`، واكتب مفتاح التثبيت وبيانات المدير. ولاستيراد تعليقات المدير السابقة اختر ملفها `backup.json` في الصفحة نفسها، فتُحفظ في حسابه وحده.
7. يحذف ملف التثبيت نفسه بعد النجاح. إن بقي فاحذفه.
8. تأكد أن `https://نطاقك/private/config.php` يعطي خطأ 403 أو 404.

عند خطأ في الاتصال راجع `private/storage/error-log.php` من مدير الملفات.

## المجلدات

| المجلد | المحتوى |
| --- | --- |
| `system/` | القارئ والمحرر، وصفحات الدخول والتسجيل وحسابي والإفصاح |
| `api/` | واجهة الخادم كلها في ملف واحد |
| `admin/` | لوحة الإدارة |
| `private/` | الإعدادات والدوال وبنية القاعدة والنسخ. لا يُفتح من الويب |

الكتب المرفقة تُحفظ نصًا في قاعدة البيانات لا ملفات، فلا يوجد مجلد رفع ولا ملف قابل للتنفيذ.

## النسخ الاحتياطي والاستعادة

- يدويًا: لوحة الإدارة، ثم «النسخ الاحتياطي». وتنبّهك اللوحة إذا مرّ أسبوع بلا نسخة.
- تلقائيًا كل أسبوع إن أتاحت الاستضافة الجدولة (Cron): `php /المسار/private/cron.php`. تُحفظ آخر 8 نسخ في `private/storage/backups`. انسخها خارج الاستضافة أيضًا.
- النسخة فيها بيانات الطلاب وتعليقاتهم، فاحفظها في مكان آمن.
- الاستعادة: أنشئ قاعدة فارغة، واستورد فيها ملف `.sql.gz` من phpMyAdmin، أو بالأمر `gunzip < النسخة.sql.gz | mysql اسم_القاعدة`.

## النقل إلى استضافة أخرى

1. خذ نسخة احتياطية من اللوحة، وأبلغ الطلاب بوقت التوقف.
2. في الاستضافة الجديدة أنشئ القاعدة، واستورد النسخة.
3. انسخ ملفات النظام كلها ومعها `private/config.php` و`private/storage/installed.lock`. لا تشغّل `install.php`.
4. عدّل في `private/config.php` بيانات القاعدة، و`site_url` إن تغيّر النطاق، و`server_place` إن تغيّر مكان الخادم.
5. جرّب النسخة الجديدة على نطاق مؤقت: ادخل بحساب المدير، وافتح كتابًا وتعليقًا، وأنشئ حسابًا تجريبيًا ثم احذفه.
6. حوّل DNS إلى الخادم الجديد، وفعّل SSL.
7. أبقِ النسخة القديمة أسبوعين دون استعمال حتى تطمئن.

الجلسات لا تنتقل، فيسجّل الجميع الدخول من جديد. وما كُتب دون إنترنت يبقى في أجهزة الطلاب ويُرفع بعد الدخول إذا لم يتغير النطاق.

### على خادم nginx

ملفات `.htaccess` تعمل على Apache وLiteSpeed فقط. أضف في إعداد الموقع على nginx:

```nginx
client_max_body_size 12m;
location ^~ /private/ { deny all; }
location ~ /\. { deny all; }
location ~* \.(sql|log|md|gz)$ { deny all; }
index index.php index.html;
add_header X-Content-Type-Options nosniff always;
add_header X-Frame-Options DENY always;
add_header Referrer-Policy same-origin always;
add_header Content-Security-Policy "default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data: blob:; font-src 'self'; connect-src 'self'; frame-ancestors 'none'; base-uri 'none'; form-action 'self'; object-src 'none'" always;
location ~ \.php$ { include fastcgi_params; fastcgi_param SCRIPT_FILENAME $document_root$fastcgi_script_name; fastcgi_pass unix:/run/php/php8.3-fpm.sock; }
```

## التحديث

- عند تعديل ملفات `system/` غيّر رقم النسخة في أول `system/sw.js`.
- نص الإفصاح في `private/privacy.php`، ورقم نسخته يتغير تلقائيًا مع تعديله. من سجّل قبل التعديل تبقى موافقته منسوبة إلى النسخة التي وافق عليها.
- الخط Tajawal مرفق في `system/fonts` برخصة OFL، فلا يتصل النظام بأي خدمة خارجية إلا روابط واتساب عند الضغط عليها.
