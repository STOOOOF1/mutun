<?php
// انسخ هذا الملف باسم config.php واملأه على الاستضافة فقط. لا ترفع config.php إلى GitHub.
return [
  // قاعدة البيانات
  'db_host' => 'localhost',
  'db_port' => 3306,
  'db_name' => '',
  'db_user' => '',
  'db_pass' => '',

  // مفتاح التثبيت: عبارة عشوائية من 16 حرفًا فأكثر، يطلبها install.php مرة واحدة
  'install_key' => '',

  // عنوان الموقع بلا شرطة أخيرة، يظهر في رسائل واتساب فقط. مثال: https://mutun.example.com
  'site_url' => '',
  // واتساب المدير بالصيغة الدولية، أرقام فقط. مثال: 9665XXXXXXXX
  'admin_whatsapp' => '',

  // مكان الخادم كما يظهر للطالب في الإفصاح. عدّله إن تغيّرت الاستضافة
  'server_place' => 'داخل المملكة العربية السعودية',

  // مدة الاحتفاظ بسجل التتبع بالأيام
  'log_days' => 180,
  // مدة «تذكرني» بالأيام، ومدة خمول الجلسة العادية بالساعات
  'remember_days' => 60,
  'idle_hours' => 12,

  // حدود الكتب لكل طالب
  'max_books' => 20,
  'max_book_bytes' => 4000000,
  'max_books_bytes' => 30000000,

  // حدود المحاولات (رفعها يفيد إن كان الطلاب خلف شبكة مدرسة واحدة)
  'login_tries_account' => 5,
  'login_tries_ip' => 40,
  'register_per_hour_ip' => 40,

  // يُترك true على الاستضافة. false للتجربة على جهازك دون HTTPS فقط
  'https_only' => true,
  // true فقط إن كان أمام الموقع وسيط موثوق مثل Cloudflare يرسل عنوان الزائر الحقيقي
  'trust_proxy' => false,
  'timezone' => 'Asia/Riyadh',
];
