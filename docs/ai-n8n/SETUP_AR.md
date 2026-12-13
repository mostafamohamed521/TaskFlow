# TaskFlow AI — دليل التثبيت والتشغيل الكامل

> **الحالة الحالية للملف المرفوع:** الـZIP يحتوي على HTML/CSS/JavaScript وملفات Visual Studio ناتجة عن Build، لكن لا يحتوي على ملفات Backend C# المصدر الأصلية (`Program.cs` / `TaskFlow.Api.csproj` / `TaskFlowDbContext.cs`). لذلك أضفنا **ملفات C# جديدة قابلة للنقل** في مسار الـBackend المتوقع، من غير ادعاء أنها اتدمجت أو اتعملها Build على API الأصلي. كذلك صفحات Create Project وProject Overview في الأرشيف تشير إلى ملفات JS/CSS أخرى غير موجودة داخل النسخة المرفوعة، وهذه مشكلة موجودة مسبقًا وليست ناتجة عن إضافة الـAI.

## ما تم إضافته بالتحديد

- `frontend/css/pages/app/taskflow-ai-features.css`: استايل مخصص لبطاقات AI مستند إلى نفس Design Tokens.
- `frontend/js/api/taskflow-ai-api.js`: API client يستخدم جلسة الـIdentity في ASP.NET وCSRF تلقائيًا؛ **بدون مفاتيح n8n أو AI في المتصفح**.
- `frontend/js/pages/app/projects/taskflow-ai-panels.js`: مكونان في صفحات المشاريع، من غير إعادة كتابة أي مكونات أخرى.
- `frontend/pages/app/projects/create.html`: إضافة روابط CSS وJS فقط لعرض AI Task Generator.
- `frontend/pages/app/projects/overview.html`: إضافة روابط CSS وJS لعرض Task Generator وProject Summary.
- `backend/src/TaskFlow.Api/Features/Ai/*.cs`: Controller وDTOs وHTTP Client وDI وinterfaces؛ تحتاج ربطها بمشروع الباك إند المصدر الموجود على جهازك.
- `docs/ai-n8n/01_AI_Task_Generator.n8n.json` و`02_AI_Project_Summary_Risks.n8n.json`: Workflow قابل للاستيراد في n8n.

## أسهل طريقة لتطبيق الإضافة بدون فقد شغل الفريق

1. فك `TaskFlow_AI_n8n_Changed_Files_Only.zip` في فولدر منفصل، مثل `D:\TaskFlow_AI_Patch`.
2. افتح PowerShell في المجلد `D:\TaskFlow_AI_Patch\TaskFlow`.
3. نفّذ:

```powershell
.\APPLY_AI_PATCH.ps1 -TargetRoot "E:\finalproject\FINISH\DEPI\TaskFlow"
```

السكريبت **يقارن SHA256 لصفحات HTML القديمة** قبل استبدالها، ويعمل Backup لأي صفحة يغيّرها. لو عندك تعديلات أحدث على الصفحات، هيسيبها ويحذّرك بدل ما يمسحها. وقتها افتح الصفحة وأضف فقط سطر CSS قبل `</head>` وسطر JS قبل `</body>`:

```html
<link rel="stylesheet" href="../../../css/pages/app/taskflow-ai-features.css" />
<script type="module" src="../../../js/pages/app/projects/taskflow-ai-panels.js"></script>
```

تأكد إنك لا تستبدل `Program.cs` أو أي ملفات الفريق. بعد تطبيق الـPatch شغّل `git status` وراجع التعديلات قبل أي Commit.

## قبل البدء: انسخ المشروع بأمان

1. احفظ نسخة Backup من المشروع الحالي.
2. لو فيه Merge Conflicts حلّها الأول. لا تستخدم `git reset --hard` أو `git clean -fd`.
3. من PowerShell داخل جذر TaskFlow:

```powershell
 git status
 git diff --check
```

4. ملف ZIP الجديد **لا يحتوي على `.git` ولا `bin/obj` ولا User Secrets ولا DP key files أو uploads**. استبدل الملفات التي عدلناها فقط أو افتحها للمقارنة. لا تحذف مجلدات المشروع الأصلية عندك.

## 1. إعداد n8n محليًا

الأسهل لو عندك Docker Desktop:

```powershell
 docker volume create n8n_data
 docker run -it --rm --name taskflow-n8n -p 5678:5678 -v n8n_data:/home/node/.n8n docker.n8n.io/n8nio/n8n
```

افتح `http://localhost:5678` وأنشئ حساب n8n محلي. في الإنتاج يجب استخدام HTTPS وحماية الوصول.

## 2. Import الـWorkflows

1. في n8n اختار **Add Workflow → Import from File**.
2. استورد `01_AI_Task_Generator.n8n.json`.
3. استورد `02_AI_Project_Summary_Risks.n8n.json`.
4. لكل Workflow افتح Node اسمها `TaskFlow Webhook`. اختر **Header Auth** credential جديدة:
   - **Name** = `X-TaskFlow-Secret`
   - **Value** = قيمة سرية طويلة خاصة بتطبيقك (مثلًا 64 حرف عشوائي).
   - لازم نفس القيمة تتخزن في User Secrets بتاعة ASP.NET Core.
5. افتح Node اسمها `AI Model Request - configure credential`.
6. أنشئ HTTP Header Auth credential:
   - **Name** = `Authorization`
   - **Value** = `Bearer YOUR_OPENAI_API_KEY` (المفتاح في Credential فقط، لا تضعه في JSON أو JavaScript أو Git).
7. اختيار الـAI model داخل Node `Validate & Prepare` مكتوب `gpt-4o-mini` كمثال. لو الموديل غير متاح لحسابك اختار موديل مناسب متاح، مع الحفاظ على JSON output.
8. اختبر كل Workflow من n8n، ثم حوّله إلى **Active** للحصول على Production webhook URLs.
9. الـURLs المتوقعة:
   - `http://localhost:5678/webhook/taskflow-ai-tasks`
   - `http://localhost:5678/webhook/taskflow-ai-summary`

ملاحظة: الـWebhook Test URL يستخدم `/webhook-test/` ويتطلب تفعيل **Listen for Test Event**؛ عند تفعيل الـWorkflow استعمل Production URL `/webhook/`.

## 3. ربط n8n بـASP.NET Core API

افتح النسخة **الكاملة الأصلية** من مشروع الـBackend على جهازك (النسخة المرفوعة هنا لا تحتوي كود المصدر). انسخ ملفات `Features/Ai` الموجودة داخل الحزمة إلى نفس المسار في المشروع الحقيقي.

في `Program.cs` أضف:

```csharp
using TaskFlow.Api.Features.Ai;

builder.Services.AddTaskFlowAi();
```

تأكد من وجود `builder.Services.AddControllers();` و`app.MapControllers();` بالفعل (لا تضيف نسخ مكررة)، وأن `app.UseAuthentication()` و`app.UseAuthorization()` متسجلين بالترتيب الصحيح.

**أمان Cookies:** الـController يحتوي `[Authorize]` و`[ValidateAntiForgeryToken]` على عمليات POST. الـClient يحصل على توكن مضاد لـCSRF من `GET /api/v1/ai/csrf`. يجب تشغيل الموقع من HTTP/HTTPS وليس فتح الصفحات بـ`file://`.

إذا كانت واجهة TaskFlow على Origin مختلف عن API، أضف CORS Policy ضيقة تحدد أصل الواجهة وتسمح بالـCredentials، واضبط SameSite/Secure cookies بما يتناسب مع HTTPS. لا تستخدم `AllowAnyOrigin()` مع Cookies.

### User Secrets — لا تكتب المفتاح في appsettings.json الحقيقي

من داخل مجلد `backend/src/TaskFlow.Api/` الأصلي (حيث يوجد csproj):

```powershell
 dotnet user-secrets init
 dotnet user-secrets set "TaskFlowAI:N8n:TaskGeneratorUrl" "http://localhost:5678/webhook/taskflow-ai-tasks"
 dotnet user-secrets set "TaskFlowAI:N8n:ProjectSummaryUrl" "http://localhost:5678/webhook/taskflow-ai-summary"
 dotnet user-secrets set "TaskFlowAI:N8n:SharedSecret" "PASTE_THE_SAME_N8N_WEBHOOK_SECRET_HERE"
```

في الإنتاج استخدم Environment Variables أو Key Vault مع HTTPS.

### 4. مهم جدًا: قراءة البيانات من قاعدة البيانات

`ITaskFlowAiDomainAdapter` يحتاج Implementation حقيقي يستخدم `TaskFlowDbContext` الموجود عندك. لم أضع كود قاعدة بيانات وهمي لأن تعريف `Task`, `Project` و`WorkspaceMember` الحقيقي غير موجود في الـZIP. **بدون الـAdapter، AI Project Summary وحفظ المهام سيرجعان HTTP 501 آمنًا**. الـTask Generator (للـDrafts) يشتغل بعد تفعيل Auth وn8n حتى قبل ربط الـAdapter، إذا لم يُرسل ProjectId.

أنشئ `TaskFlowAiDomainAdapter` داخل مشروعك الفعلي بحيث:

- `ReadAuthorizedProjectAsync(projectId, userId, ...)`: يتأكد من عضوية المستخدم أو صلاحية المشروع أولًا عن طريق PermissionService الموجود، ثم يجلب المشروع ومهامه من SQL Server، ويرجع `AuthorizedAiProjectSnapshot`؛ لو المستخدم لا يملك صلاحية يرجع null.
- احسب `CompletedTasks` و`OverdueTasks` من القاعدة وليس من الـAI ولا من المتصفح.
- `CommitAuthorizedTasksAsync(...)`: يتأكد من صلاحية إنشاء Tasks، يراجع كل Task، ينشئها في نفس Project عبر Services الحالية، ويعمل SaveChanges transaction؛ لا تحفظ أي شيء بمجرد Generate.
- سجل الخدمة قبل/بعد `AddTaskFlowAi` بما يضمن استبدال fallback؛ مثال:

```csharp
builder.Services.AddScoped<ITaskFlowAiDomainAdapter, TaskFlowAiDomainAdapter>();
```

لا يمكن كتابة Implementation موثوق يتطابق مع أسماء الجداول والـEntities بدون ملفات المصدر الحقيقية؛ لا تستخدم `DbContext` مختلف.

## 5. ربط Frontend وتشغيله

الصفحات المعدلة:

- `/frontend/pages/app/projects/create.html` — AI Task Generator.
- `/frontend/pages/app/projects/overview.html` — AI Task Generator + AI Project Summary.

الـJS يرسل الطلبات لنفس Origin افتراضيًا. لو الواجهة والباك على منفذين مختلفين أضف داخل `<head>` **في الصفحتين**:

```html
<meta name="taskflow-api-base" content="https://localhost:7100" />
```

استبدل `7100` بعنوان الـAPI الحقيقي من `launchSettings.json` على جهازك. الكود لا يحتاج مفاتيح n8n في الـFrontend.

الصفحة `overview.html` تحتاج Project ID حقيقي في الرابط للـSummary وSave:

`/frontend/pages/app/projects/overview.html?projectId=YOUR_PROJECT_GUID`

لو نظام التنقل الحالي يستخدم projectId من localStorage أو URL مختلف، عدّل فقط آلية استخراج `projectId` في `taskflow-ai-panels.js` بعد مراجعة الـRouter عندك، ولا تحط GUID ثابت.

## 6. التسلسل المتوقع أمام المستخدم

**Generate Tasks:**

1. افتح Create Project أو Project Overview.
2. اكتب وصف مشروع أكثر من 15 حرفًا.
3. اضغط `Generate task suggestions`.
4. الـFrontend → ASP.NET Core Auth + CSRF → n8n Webhook → AI Model → n8n JSON → API validation → الشاشة.
5. تظهر مسودة مهام قابلة للتحديد. `Copy selected tasks` متاح للمعاينة.
6. في Overview: `Create selected tasks` لا يتفعل بشكل حقيقي إلا بعد وجود ProjectId وAdapter يكتب في SQL Server.

**Project Summary:**

1. افتح Project Overview برابط يحمل ProjectId حقيقي.
2. اضغط `Analyze project`.
3. ASP.NET يتحقق من العضوية والصلاحية، يقرأ SQL Server، ويرسل Snapshot محددة إلى n8n.
4. الـAI يرجع summary وhealth وrisks وnextActions، وتظهر في نفس التصميم.

## 7. أوامر الاختبار

من جذر Backend الحقيقي:

```powershell
 dotnet restore
 dotnet build
 dotnet test
```

تحقق من API يدويًا عبر DevTools Network:

- `GET /api/v1/ai/csrf` يجب أن يعيد token.
- `POST /api/v1/ai/generate-tasks` بدون Login يجب أن يُرفض.
- `POST /api/v1/ai/generate-tasks` مع Login وCSRF صحيح ينبغي أن يعيد `data.tasks` بعد إعداد n8n.
- `POST /api/v1/ai/project-summary` لمشروع غير مسموح يجب ألا يكشف بياناته.
- `POST /api/v1/ai/commit-tasks` لا يحفظ حتى يختار المستخدم ويؤكد.

تجربة HTTP request يدويًا تتم بنفس Cookie+CSRF للمتصفح؛ لا تضع سر n8n في DevTools.

## 8. ماذا لو ظهر خطأ؟

| الرسالة | السبب المحتمل | الحل |
|---|---|---|
| `401 Please sign in` | جلسة Identity غير موجودة | سجل الدخول إلى TaskFlow؛ راجع Cookies |
| `403` | لا توجد صلاحية أو CSRF خاطئ | تحقق من Cookie وHeader `X-CSRF-TOKEN` ومن PermissionService |
| `503 AI integration is not configured` | Webhook URL أو SharedSecret غير محفوظ | اضبط User Secrets وشغل n8n |
| `502 AI workflow` | n8n أو AI Model أعاد خطأ أو JSON غير صالح | افتح Executions داخل n8n |
| `501 SQL Server project adapter is not configured` | لم توصل الـAdapter بقاعدة البيانات | نفّذ `ITaskFlowAiDomainAdapter` من Entities الحالية |
| `404` | API route أو webhook route غير صحيح | راجع port و`/webhook/` و`app.MapControllers()` |
| CSS أو JS قديم مش بيظهر | كاش المتصفح | جرّب Ctrl+F5 وتأكد من روابط الملفات |
| صفحة المشاريع الأصلية لا تعمل | ملفات JS/CSS مفقودة **داخل ZIP المصدر** | انسخ ملفات المصدر الأصلية من مشروعك على الجهاز |

## 9. ملفات مهمة لا تدخل Git/ZIP

`.git/`, `.vs/`, `bin/`, `obj/`, `App_Data/dp-keys/`, `App_Data/uploads/`, `*.user`, أي credentials أو User Secrets أو ملفات `.env` الحقيقية.

## 10. حدود ما يمكن التحقق منه هنا

- تم إنشاء ملفات الواجهة والـAPI والـWorkflows، من غير تغيير التصميم العام أو صفحات غير محددة.
- تم فحص بنية ملفات n8n وصحة JavaScript Syntax.
- **لم يتم اختبار الاتصال الفعلي بـn8n أو OpenAI أو SQL Server أو تسجيل الدخول** من هنا.
- **لم يمكن عمل `dotnet build`** لأن الأرشيف لا يحتوي على `.csproj` و`Program.cs` الأصليين، وSDK .NET غير متوفر في بيئة تنفيذ الحزمة.
- الصفحات الأصلية references لبعض ملفات CSS/JS غير موجودة مسبقًا في ZIP.

أفضل طريقة للوصول إلى تكامل كامل: ارفع نسخة ZIP صحيحة تحتوي `backend/src/TaskFlow.Api/Program.cs` و`TaskFlow.Api.csproj` و`TaskFlowDbContext.cs` والـEntities/Services، وبعدها يمكن كتابة Adapter مطابق واختبار الـBuild.
