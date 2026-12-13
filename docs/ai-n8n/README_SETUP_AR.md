# TaskFlow — Backend كامل + تكامل n8n وGemini

## ما الذي يوجد في النسخة؟

هذه النسخة مبنية على `TaskFlow_Final_Project_Verified.zip` المرفوع، وليس مشروعًا جديدًا. السورس الأساسي للـBackend كان موجودًا بالفعل في هذا الملف، وتم **الإبقاء عليه** (ASP.NET Core .NET 10، EF Core/SQL Server، Identity، Controllers، Services، DTOs، Migrations، Unit/Integration Tests).

أضفنا وحدة `Features/Ai/` متكاملة مع خدمات المشروع والمهام والصلاحيات الحالية، وعميل API في JavaScript وبطاقتين في صفحة Project Overview بنفس CSS الأصلي تقريبًا. لا يوجد اتصال مباشر من المتصفح بـn8n أو تسريب لمفاتيحه.

### الميزتان

- **Generate Tasks:** إرسال وصف المشروع لـn8n → Gemini → إرجاع 1–15 اقتراحًا، مع اختيار المهام قبل حفظها. الحفظ ينفَّذ بواسطة `TaskService` الحالي في SQL Server ضمن Transaction واحدة.
- **Project Summary:** السيرفر يتحقق من صلاحية مشاهدة المشروع، يجمع أعداد المهام والمهام المتأخرة وعينة من 60 مهمة كحد أقصى، ويرسلها لـn8n، ثم يعرض ملخصًا ومخاطر وخطوات مقترحة.

## 1 — تجهيز الجهاز (Windows)

1. افتح Visual Studio 2022 أو أحدث، وثبّت .NET 10 SDK وASP.NET Core workload.
2. ثبّت SQL Server Express/LocalDB أو استخدم SQL Server الموجود لديك.
3. فك ضغط ZIP الكامل في **مجلد جديد**؛ لا تستبدل نسخة Git الحالية ولا تمسح ملفات الفريق.
4. افتح `backend/TaskFlow.slnx` في Visual Studio أو Terminal.
5. افتح PowerShell داخل `backend/src/TaskFlow.Api`.

## 2 — اضبط SQL Server باستخدام User Secrets

```powershell
dotnet user-secrets set "ConnectionStrings:TaskFlow" "Server=(localdb)\MSSQLLocalDB;Database=TaskFlowDb;Trusted_Connection=True;TrustServerCertificate=True;MultipleActiveResultSets=true"
```

تأكد أن خدمة `(localdb)\MSSQLLocalDB` موجودة؛ لو تستخدم SQL Server آخر، غيّر Connection String بما يناسبه. لا ترفع كلمات المرور على Git.

## 3 — اضبط n8n Cloud

أنت جهزت ونشرت Workflowين على n8n Cloud. الروابط المرجعية المتوقعة:

- Generator: `https://taskflowdepi.app.n8n.cloud/webhook/taskflow-ai-tasks`
- Summary: `https://taskflowdepi.app.n8n.cloud/webhook/taskflow-ai-summary`

**تحقق من الروابط من شاشة Webhook → Production URL في n8n**؛ قد تتغير إذا أعدت استيراد Workflow.

### إجراء أمني إلزامي

**مفتاح Webhook القديم ظهر داخل المحادثة عدة مرات؛ لا تستخدمه مرة أخرى.** أنشئ Secret جديدًا قويًا، وحدث **نفس** Header Auth Credential في الـWorkflowين (Header `X-TaskFlow-Secret`). مفتاح Gemini محفوظ داخل n8n Credential باسم `x-goog-api-key` ولا يُكتب في C# أو JavaScript.

في PowerShell داخل `backend/src/TaskFlow.Api`:

```powershell
dotnet user-secrets set "TaskFlowAI:N8n:TaskGeneratorUrl" "https://taskflowdepi.app.n8n.cloud/webhook/taskflow-ai-tasks"
dotnet user-secrets set "TaskFlowAI:N8n:ProjectSummaryUrl" "https://taskflowdepi.app.n8n.cloud/webhook/taskflow-ai-summary"
dotnet user-secrets set "TaskFlowAI:N8n:SharedSecret" "PASTE_THE_NEW_PRIVATE_SECRET_HERE"
```

استبدل آخر قيمة بمفتاحك **الجديد** على جهازك فقط. لا ترسله لأي شخص.

## 4 — تشغيل Backend

من مجلد `backend`:

```powershell
dotnet restore TaskFlow.slnx
dotnet build TaskFlow.slnx -c Debug
dotnet ef database update --project src/TaskFlow.Api/TaskFlow.Api.csproj
dotnet run --project src/TaskFlow.Api/TaskFlow.Api.csproj --launch-profile http
```

إذا لم يكن `dotnet ef` مثبتًا:

```powershell
dotnet tool install --global dotnet-ef
```

**لا تحذف الـMigrations القديمة**؛ النسخة تتضمن الهجرات الأصلية. تشغيل `dotnet ef database update` على قاعدة بيانات موجودة يستلزم أخذ نسخة احتياطية قبل التطبيق.

رابط الـAPI الافتراضي في الفرونت `http://localhost:5080` (راجع `Properties/launchSettings.json` للتأكيد).

## 5 — تشغيل Frontend

افتح Terminal في مجلد `frontend` وشغّل سيرفر محليًا مثل:

```powershell
py -m http.server 5500
```

افتح `http://localhost:5500`، وسجّل الدخول. انتقل إلى Projects → Project Overview لمشروع موجود. ستظهر بطاقتا AI بعد تحميل بيانات المشروع من السيرفر.

إعدادات `frontend/js/data/api-config.js` تضبط `useApi: true` و`baseUrl: http://localhost:5080`. تأكد أن `Cors:AllowedOrigins` في إعدادات السيرفر تتضمن `http://localhost:5500`؛ هذه القيمة موجودة بالفعل في `appsettings.Development.json`.

## 6 — خطوات الاستخدام داخل المنصة

1. أنشئ مشروعًا ووصفًا له، أو افتح مشروعًا موجودًا بصلاحية Editor/Manager.
2. افتح `Project Overview` الخاصة به؛ تأكد أن الرابط يحتوي على `?project=<GUID>`.
3. اكتب وصفًا مناسبًا في **AI Task Generator** (10 أحرف على الأقل)، واضغط **Generate suggestions**.
4. اختر المهام التي تريدها، واضغط **Save selected tasks**؛ تُحفظ باستخدام نفس `TaskService` والأعمدة في Kanban الحالي.
5. اضغط **Analyze project** في البطاقة الثانية؛ سيتم حساب الملخص من سجلات SQL Server الفعلية.
6. حدّث الصفحة وتأكد من ظهور المهام المحفوظة. ملخص AI لا يغيّر المهام أو مواعيدها تلقائيًا.

## 7 — المسارات التي أضيفت

كلها تحتاج Session صحيحة وCSRF Token للـPOST ويُطبّق عليها فحص الصلاحيات:

| Method | Endpoint | الوظيفة | مستوى الصلاحية |
|---|---|---|---|
| POST | `/api/v1/ai/projects/{projectId}/generate-tasks` | اقتراح مهام من وصف المشروع | Edit |
| POST | `/api/v1/ai/projects/{projectId}/apply-tasks` | اعتماد وحفظ 1–15 مهمة | Edit |
| POST | `/api/v1/ai/projects/{projectId}/summary` | ملخص المخاطر من بيانات SQL Server | View |

الطلبات ترجع Envelope موحدًا `{success,message,data,...}`. الـSDK يتعامل مع Cookie + CSRF تلقائيًا. لا ترسل `X-TaskFlow-Secret` من المتصفح.

**مثال اقتراح:**

```json
{"description":"Build a website with authentication, a dashboard and project tasks."}
```

**مثال اعتماد:**

```json
{"tasks":[{"title":"Build Login","description":"Implement an account login form","priority":"High","estimatedHours":8}]}
```

## 8 — الاختبارات المطلوبة قبل الاعتماد النهائي

من المجلد الرئيسي:

```powershell
node backend/frontend-api-sdk/contract-tests/check-sdk-contract.mjs
node frontend/tests/check-imports.mjs
node frontend/tests/check-links.mjs
node frontend/tests/check-sdk-sync.mjs
node frontend/tests/ai-api-contract.test.mjs
```

ومن `backend`:

```powershell
dotnet test TaskFlow.slnx
```

اختبر أيضًا 401 عند عدم تسجيل الدخول، و403 عند عدم امتلاك Edit، و404 عند طلب مشروع من Workspace آخر، وانقطاع n8n، وتكرار طلب Save، وإغلاق الميزة لعميل Client Portal.

## 9 — حدود التحقق في النسخة المسلمة

- فحص JavaScript وImport/Links/SDK/Contract Tests نجح في بيئة إنشاء الحزمة.
- **لم يتم تشغيل `dotnet build` أو `dotnet test`** لأن بيئة إنشاء الحزمة لا تحتوي .NET SDK، ولذلك لا يمكن الجزم بأن كل ملفات C# تعمل دون خطأ Compile في جهازك.
- **لم يتم اختبار اتصال SQL Server الحقيقي أو ASP.NET Core ↔ n8n من هذه البيئة**. اختبارات PowerShell التي أجريتها أنت أثبتت أن الـWebhooks تجيب بنجاح باستخدام Gemini، لكن هذا مستقل عن تشغيل الـBackend.
- المشروع الأساسي كان يحوي أكثر من 300 ملف C#؛ احتفظنا بها، ولم نعد كتابة الموديولات الأصلية.

## 10 — تشخيص المشاكل

- **401** من TaskFlow API: أعد تسجيل الدخول وتأكد من Cookies.
- **403** من TaskFlow API: الصلاحية غير كافية؛ ليس مفتاح n8n.
- **502** من `ai_provider_unavailable`: تحقق من Webhook URL، وSecret الجديد، ومن Executions داخل n8n ومن Billing/Free limits في Gemini.
- **CSRF error:** تأكد أن SDK Fetch يرسل `X-XSRF-TOKEN` بعد GET `/api/v1/auth/csrf-token`.
- **الواجهة لا تعرض AI:** افتح مشروعًا فعليًا في API mode ويكون الرابط فيه `project=<GUID>`. تحقق من DevTools Console/Network.
- **dotnet not found:** ثبّت .NET 10 SDK وافتح Terminal جديدًا.
- **SQL connection failed:** راجع اسم SQL Server وConnection String وتطبيق migrations.

## 11 — أهم الملفات الجديدة

```text
backend/src/TaskFlow.Api/Features/Ai/
  AiDtos.cs
  AiProviderException.cs
  AiN8nClient.cs
  AiProjectService.cs
  AiController.cs
frontend/js/api/sdk/aiApi.js
backend/frontend-api-sdk/js/aiApi.js
frontend/js/pages/app/projects/ai-project-tools.js
frontend/css/pages/app/projects/ai-tools.css
frontend/tests/ai-api-contract.test.mjs
```

أي تغييرات في `backend/frontend-api-sdk/js/` يجب نقلها إلى `frontend/js/api/sdk/` (نسختان متزامنتان عمدًا في بنية المشروع الحالية).
