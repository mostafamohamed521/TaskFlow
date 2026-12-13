# TaskFlow — Gemini + n8n AI Integration | دليل عربي

## الحالة الحالية (اقرأ أولًا)
- هذه النسخة مبنية مباشرة على `TaskFlow(1).zip` المرفوع من المستخدم، مع الاحتفاظ بمجلدات الواجهة والتصميمات الأصلية، وإضافة ميزتين AI فقط.
- **تم نجاح الاختبار الفعلي على حساب n8n Cloud الخاص بالمستخدم** عبر PowerShell لميزتي توليد المهام وتحليل المشروع، كما ظهر في المحادثة.
- ملفات المشروع المرفوع لا تتضمن `Program.cs` أو `.csproj` أو سورس قاعدة البيانات؛ ملفات `backend/` الأصلية كانت تحتوي مخرجات تشغيل وملفات محلية. لذلك لا يمكن وصف ربط SQL Server والـAuthentication أو حفظ المهام بأنه مكتمل.
- تم وضع ملفات تكامل C# في `backend/src/TaskFlow.Api/Features/Ai/` مع `ITaskFlowAiDomainAdapter` يحتاج تنفيذ على سورس الـBackend الأصلي عند المستخدم.
- **لم يُنفذ `dotnet build` هنا لعدم توفر .NET SDK أو سورس Backend الأصلي داخل النسخة المرفوعة.** لا يُدّعى خلاف ذلك.

## 1. ماذا أضفنا إلى الواجهة؟
- `frontend/pages/app/projects/create.html`: بطاقة AI Task Generator.
- `frontend/pages/app/projects/overview.html`: بطاقة Task Generator وبطاقة Project Summary.
- `frontend/css/pages/app/taskflow-ai-features.css`: تصميم معزول يلتزم بألوان TaskFlow.
- `frontend/js/pages/app/projects/taskflow-ai-panels.js`: التفاعل وإظهار النتائج والموافقة على المهام.
- `frontend/js/api/taskflow-ai-api.js`: استدعاء ASP.NET Core مع Cookie وCSRF، وليس n8n من المتصفح.

## 2. إعداد n8n Cloud الذي اشتغل عندك بالفعل
روابط Webhooks (تؤخذ من n8n نفسه ويجب مطابقتها):
- Generate: `https://taskflowdepi.app.n8n.cloud/webhook/taskflow-ai-tasks`
- Summary: `https://taskflowdepi.app.n8n.cloud/webhook/taskflow-ai-summary`

**لا تستورد الـWorkflows الموجودة في docs فوق الـWorkflows المنشورة بدون داعٍ.** هي نسخ مصدرية احتياطية مُحدّثة لـGemini. لو استوردتها في Workflow جديد، اضبط Credential `TaskFlow Gemini API` في AI Model Request، و`TaskFlow Webhook Security` في Webhook، ثم Publish.

**أمان:** مفتاح X-TaskFlow-Secret القديم ظهر في المحادثة؛ بدّله فورًا في n8n قبل أي استخدام لاحق، ثم ضعه فقط في .NET User Secrets. لا تضع أي مفتاح داخل JS أو الملفات المرفوعة إلى GitHub.

## 3. ربط ملفات AI بالسورس الحقيقي لـASP.NET Core
لو موجود عندك على الكمبيوتر سورس الـBackend الكامل، انقل الملفات الأربعة من:
`backend/src/TaskFlow.Api/Features/Ai/`
إلى نفس المسار في مشروعك الحقيقي. افتح `Program.cs` وأضف:

```csharp
using TaskFlow.Api.Features.Ai;
// قبل builder.Build():
builder.Services.AddTaskFlowAi();
```

شغّل الأوامر التالية **داخل مجلد TaskFlow.Api الذي يحتوي .csproj**:

```powershell
dotnet user-secrets init
dotnet user-secrets set "TaskFlowAI:N8n:TaskGeneratorUrl" "https://taskflowdepi.app.n8n.cloud/webhook/taskflow-ai-tasks"
dotnet user-secrets set "TaskFlowAI:N8n:ProjectSummaryUrl" "https://taskflowdepi.app.n8n.cloud/webhook/taskflow-ai-summary"
dotnet user-secrets set "TaskFlowAI:N8n:SharedSecret" "PASTE_YOUR_NEW_PRIVATE_SECRET_HERE"
dotnet restore
dotnet build
```

يجب توفر تسجيل Identity + Authentication + Authorization + Controller mapping + CORS وAntiforgery المناسبين. راجع `Program.cs` الحقيقي؛ هذا الأرشيف لا يحتويه.

### خطوة لازمة لمنع 501
نفّذ `ITaskFlowAiDomainAdapter` باستخدام `TaskFlowDbContext` وPermissionService الفعليين، ثم سجّله في DI بدل `AiDomainAdapterNotConfigured` الافتراضي. يجب أن:
1. يتأكد من أن المستخدم له صلاحية قراءة المشروع.
2. يقرأ المهام ونسب الإنجاز والساعات الحقيقية.
3. يحفظ فقط المهام التي وافق المستخدم عليها، باستخدام transaction وصلاحية إنشاء مهام.
4. يمنع الوصول لمشاريع Workspace آخر أو عميل آخر.

من غير الـAdapter ده، **Project Summary الحقيقي وحفظ Tasks في SQL Server مش شغالين** رغم نجاح n8n في الاختبار المنفصل.

## 4. التشغيل بعد دمج سورس Backend
1. ابدأ SQL Server ثم ASP.NET Core API.
2. افتح صفحة TaskFlow من HTTP server حقيقي، مش `file://`.
3. سجّل دخول بحساب مصرح له.
4. افتح `frontend/pages/app/projects/create.html` وجرب Generate.
5. افتح مشروعًا باستخدام `projectId` صحيح في Query String لصفحة `overview.html` وجرب Analyze.
6. راقب Network tab في المتصفح: الطلبات إلى `/api/v1/ai/*`، وليس إلى عنوان n8n مباشر.
7. راجع n8n Executions وتأكد من نجاح الطلب.
8. جرّب حفظ Tasks ثم Refresh وتأكد أن SQL Server يحتفظ بها.

## 5. اختبارات ضرورية قبل وصف الميزة بأنها مكتملة
- Unauthenticated -> 401؛ ليس صفحة HTML.
- User without permission -> 403/404 حسب سياسة الموارد.
- CSRF missing -> rejected POST.
- Wrong webhook secret -> rejected.
- n8n/model unavailable -> friendly error.
- Cross-workspace/cross-client access -> denied.
- AI suggested tasks never persist before explicit approval.
- Server-side validation for all generated tasks.
- Preserve original HTML/CSS functionality and responsive layouts.

## 6. الملفات غير الموجودة في ZIP المرفوع
`backend/src/TaskFlow.Api/Program.cs`, `TaskFlow.Api.csproj`, `TaskFlowDbContext.cs`, Identity source, Entity mappings, project/task services. لا يمكن استعادتها من ملفات bin/obj ولا يستحسن استبدالها بمشروع مختلق؛ استخدم نسخة المشروع من جهازك.
