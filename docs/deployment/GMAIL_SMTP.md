# Gmail SMTP Setup Guide (TaskFlow)

TaskFlow sends transactional e-mails (account verification, password resets, e-mail change confirmations, workspace/client invitations, welcome messages, and security alerts) through **MailKit** and a persistent background **outbox** (`EmailOutboxMessages`) so HTTP requests never block on SMTP latency.

In `Development`, the default `Email:Mode` is `DevelopmentSink` (writes `.txt` files to `backend/src/TaskFlow.Api/App_Data/dev-emails/` and never sends real mail). Follow these steps when you want TaskFlow to send real e-mails through Gmail.

---

## 1. Create a Google App Password

Gmail blocks normal account passwords on SMTP. You must use a 16-character **App Password**:

1. Sign in to your Google Account at <https://myaccount.google.com/security>.
2. Enable **2-Step Verification** (App Passwords are only available after 2-Step Verification is turned on).
3. Open **Security** → **2-Step Verification** → **App passwords** (or search for *App passwords* in the Google Account search bar).
4. Create an app password named `TaskFlow` and copy the 16-character code.
5. Remove all spaces from the 16-character code before configuring TaskFlow.

> **Important:** `Email:FromAddress` must match your Gmail address (or an approved Gmail "Send mail as" alias), because Gmail rewrites unverified `From` headers to your authenticated account address.

---

## 2. Configure local development with `dotnet user-secrets`

Never commit passwords or SMTP credentials to `appsettings.json` or Git. Store them in `user-secrets`:

```powershell
cd backend\src\TaskFlow.Api
dotnet user-secrets set "Email:Mode" "Smtp"
dotnet user-secrets set "Email:FromAddress" "YOUR_ADDRESS@gmail.com"
dotnet user-secrets set "Email:FromName" "TaskFlow"
dotnet user-secrets set "Email:Smtp:Host" "smtp.gmail.com"
dotnet user-secrets set "Email:Smtp:Port" "587"
dotnet user-secrets set "Email:Smtp:EnableSsl" "true"
dotnet user-secrets set "Email:Smtp:Username" "YOUR_ADDRESS@gmail.com"
dotnet user-secrets set "Email:Smtp:Password" "THE_16_CHARACTER_APP_PASSWORD"
dotnet user-secrets set "App:FrontendBaseUrl" "http://localhost:5500"
```

- **Port 587** uses `STARTTLS` (`SecureSocketOptions.StartTls`).
- **Port 465** uses implicit TLS (`SecureSocketOptions.SslOnConnect`).
- Certificate validation is always enabled.
- Make sure `App:FrontendBaseUrl` matches the exact host and port where `frontend/` is served (e.g. `http://localhost:5500` for VS Code Live Server or `http://localhost:8000` for Python/Node HTTP server).

To switch back to local `.txt` files without sending real mail:

```powershell
dotnet user-secrets set "Email:Mode" "DevelopmentSink"
```

---

## 3. Configure production with environment variables

In production, set the exact same keys via environment variables (never in `appsettings.json`) or your cloud secret manager:

```text
Email__Mode=Smtp
Email__FromAddress=no-reply@yourdomain.com
Email__FromName=TaskFlow
Email__Smtp__Host=smtp.gmail.com
Email__Smtp__Port=587
Email__Smtp__EnableSsl=true
Email__Smtp__Username=YOUR_ADDRESS@gmail.com
Email__Smtp__Password=THE_16_CHARACTER_APP_PASSWORD
App__FrontendBaseUrl=https://app.yourdomain.com
```

In non-development environments, startup **fails fast** if `Email:Mode` is `Smtp` and `FromAddress`, `Host`, `Port`, `Username`, or `Password` is missing.

---

## 4. Gmail limits & moving to a production transactional provider

Personal `@gmail.com` accounts have a daily sending limit of roughly **500 recipients/day** (and are intended for personal/development use, not high-volume SaaS traffic). For production workloads:

- Use a dedicated transactional provider such as **Brevo**, **SendGrid**, **Mailgun**, **Amazon SES**, **Resend**, or **Google Workspace SMTP Relay**.
- Configure **SPF**, **DKIM**, and **DMARC** DNS records on your custom sending domain so verification and reset messages do not land in spam.
- TaskFlow keeps SMTP delivery behind `IEmailTransport` / `IEmailService`, so swapping to an HTTP provider SDK requires implementing a single interface without changing any feature services.

---

## 5. Verify connectivity and send a test e-mail

1. **CLI connectivity check** (connects and authenticates without sending real user data or printing secrets):
   ```powershell
   dotnet run --project backend\src\TaskFlow.Api --launch-profile http -- --check-smtp
   ```
2. **Admin test e-mail endpoint** (requires an authenticated Workspace Owner or Admin session and CSRF header `X-XSRF-TOKEN`; rate-limited):
   - `GET /api/v1/admin/email/check`
   - `POST /api/v1/admin/email/test` with `{ "workspaceId": "...", "toEmail": "you@example.com" }`

---

## 6. Troubleshooting

| Symptom / Error | Likely Cause | Fix |
|---|---|---|
| `535 5.7.8 Username and Password not accepted` | Normal Google password used instead of an App Password, spaces left in App Password, or 2-Step Verification is off. | Turn on 2-Step Verification, generate a fresh 16-char App Password, strip spaces, and re-set `Email:Smtp:Password`. |
| `5.7.0 Authentication Required` | TLS/STARTTLS not negotiated before `AUTH`. | Ensure `Email:Smtp:EnableSsl` is `true` and port is `587` (STARTTLS) or `465` (SSL). |
| Connection timeout / socket error | Corporate/ISP firewall blocking outbound port 587 or 465. | Try port `465` or `587`, or allow outbound TCP 587/465 in Windows Defender / firewall. |
| E-mails land in Spam | Sending from personal `@gmail.com` with mismatched `FromAddress` or missing SPF/DKIM/DMARC on custom domain. | Match `Email:FromAddress` to `Email:Smtp:Username`; for custom domains use a transactional provider with SPF/DKIM/DMARC. |
| Verification/reset link opens 404 or wrong port | `App:FrontendBaseUrl` does not match the frontend server port. | Set `App:FrontendBaseUrl` to `http://localhost:5500` (Live Server) or `http://localhost:8000` and restart the API. |
| Outbox row stays in `DeadLetter` | Exceeded `Email:Smtp:MaxRetries` (default 5) due to permanent auth/config error. | Fix the SMTP secret, inspect masked `LastError` in `EmailOutboxMessages` (no passwords are stored), and re-trigger or reset `Status = 0` (`Pending`). |
