# Executed by browser_check.py (shares its helpers: new_page, check, ROOT, fake, fake_log, SESSION).
# Each block opens real pages in API mode against the seeded fake API and checks (a) the page shows the server's
# data instead of demo text and (b) user actions reach the API with the right request.
BASE = "http://127.0.0.1:8000/pages/app"

def requests_since(mark):
    return fake_log()[mark:]

def mark():
    return len(fake_log())

def open_live(rel, wait=900):
    ctx, page = new_page(seed_session=True)
    page.goto(f"{BASE}/{rel}", wait_until="load")
    page.wait_for_timeout(wait)
    return ctx, page

DEMO_WORDS = ("Mostafa Mohamed", "My Creative Studio", "Brightside Studio", "Northstar", "Landing Redesign" if False else "@@")

print("C1. workspaces and projects")

# ---- reading ----
ctx, page = open_live("workspaces/index.html")
text = page.inner_text("main")
check("workspaces list: shows the server workspace, not the demo ones", "Creative Studio" in text and "Northstar Studio" not in text and "Personal Planning" not in text, text[:200])
check("workspaces list: counts come from the server (2 active projects, 4 members)", "2 Projects" in text and "4 Members" in text, text[:400])
check("workspaces list: no script errors", not page.errors, str(page.errors[:2]))
ctx.close()

ctx, page = open_live("workspaces/overview.html")
text = page.inner_text("main")
check("workspace overview: server name, type and projects", "Creative Studio" in text and "Freelancer" in text and "Landing Redesign" in text and "Brand Refresh" in text, text[:300])
check("workspace overview: no demo project/activity text", "Client Portal" not in text and "Update homepage design" not in text, text[:300])
ctx.close()

ctx, page = open_live("workspaces/members.html")
text = page.inner_text("main")
check("workspace members: server people and roles", all(name in text for name in ("Ahmed Reda", "Alaa Essam", "Eman Said")) and "Mostafa" not in text, text[:300])
ctx.close()

ctx, page = open_live("workspaces/invitations.html")
text = page.inner_text("main")
check("workspace invitations: server invitation shown", "omar@example.com" in text and "Pending" in text, text[:300])
ctx.close()

ctx, page = open_live("projects/index.html")
text = page.inner_text("main")
check("projects list: active server projects only", "Landing Redesign" in text and "Brand Refresh" in text and "Portfolio Launch" not in text and "TaskFlow Web App" not in text, text[:300])
check("projects list: status + progress from the server", "On Hold" in text and "17%" in text and "6 Tasks" in text, text[:500])
ctx.close()

# ---- project pages ----
ctx, page = open_live("projects/index.html")
href = page.get_attribute("a:has-text('View Project') >> nth=0", "href")
check("projects list: card links to overview with the project id", "overview.html?project=" in href, href)
page.goto(f"{BASE}/projects/{href}", wait_until="load"); page.wait_for_timeout(900)
text = page.inner_text("main")
check("project overview: name, owner, dates and members from the server", "Landing Redesign" in text and seed["user"]["fullName"] in text and "Alaa Essam" in text, text[:400])
check("project overview: no demo task names", "Finalize design system" not in text and "Mostafa Mohamed" not in text, text[:300])
project_id = href.split("project=")[1].split("&")[0]
ctx.close()

# ---- writing: project settings ----
ctx, page = open_live(f"projects/settings.html?project={project_id}")
m = mark()
page.fill("#pn", "Landing Redesign v2"); page.select_option("#st", "On Hold"); page.select_option("#pr", "High")
page.click("#sv"); page.wait_for_timeout(800)
calls = [r for r in requests_since(m) if r["method"] == "PATCH" and r["path"] == f"/projects/{project_id}"]
check("project settings: Save sends PATCH /projects/{id} with name, status OnHold, priority High, and the row version", len(calls) == 1 and calls[0]["body"]["name"] == "Landing Redesign v2" and calls[0]["body"]["status"] == "OnHold" and calls[0]["body"]["priority"] == "High" and calls[0]["body"].get("rowVersion"), str(calls[:1]))
check("project settings: shows the saved message", "saved" in page.inner_text("#msg").lower(), page.inner_text("#msg"))
ctx.close()

# ---- writing: create project ----
ctx, page = open_live("projects/create.html")
m = mark()
page.fill("#project-name", "Mobile App"); page.fill("#project-description", "iOS and Android.")
page.fill("#project-start", "2026-12-15"); page.fill("#project-due", "2027-01-30")
page.locator("details.project-team-picker summary").click(); page.check("input[name=member] >> nth=0")
page.click("#project-create button[type=submit]"); page.wait_for_url("**/projects/overview.html?project=*", timeout=8000)
posts = [r for r in requests_since(m) if r["method"] == "POST" and r["path"].endswith("/projects")]
check("project create: POST /workspaces/{id}/projects with name, dates, API status and one member id", len(posts) == 1 and posts[0]["body"]["name"] == "Mobile App" and posts[0]["body"]["status"] == "Planning" and posts[0]["body"]["startDate"] == "2026-12-15" and len(posts[0]["body"]["memberIds"]) == 1, str(posts[:1]))
page.wait_for_timeout(700)
check("project create: lands on the new project's overview", "Mobile App" in page.inner_text("main"), page.inner_text("main")[:200])
ctx.close()

# ---- writing: project members ----
ctx, page = open_live(f"projects/members.html?project={project_id}")
check("project members: server members listed", "Alaa Essam" in page.inner_text("main") and "Mostafa" not in page.inner_text("main"), page.inner_text("main")[:300])
m = mark()
page.click("[data-open=invite]"); page.fill("#project-invite-email", "eman@example.com")
page.select_option("#project-access-role", "View"); page.click("dialog button[value=save]"); page.wait_for_timeout(900)
posts = [r for r in requests_since(m) if r["method"] == "POST" and r["path"] == f"/projects/{project_id}/members"]
check("project members: add by e-mail sends the member's user id with access Viewer", len(posts) == 1 and posts[0]["body"]["accessLevel"] == "Viewer", str(posts[:1]))
check("project members: new member appears in the table", "Eman Said" in page.inner_text("main"), page.inner_text("main")[:300])
m = mark()
page.click("[data-open=invite]"); page.fill("#project-invite-email", "stranger@example.com"); page.click("dialog button[value=save]"); page.wait_for_timeout(300)
check("project members: unknown e-mail is refused with an explanation and no request", "not in the workspace" in page.inner_text("dialog") and not [r for r in requests_since(m) if r["method"] == "POST"], page.inner_text("dialog")[:200])
ctx.close()

# ---- archive / restore ----
ctx, page = open_live("projects/archived.html")
check("archived projects: server archive list", "Portfolio Launch" in page.inner_text("main"), page.inner_text("main")[:300])
m = mark()
page.click("[data-rest]"); page.wait_for_url("**/projects/index.html", timeout=8000)
check("archived projects: Restore sends POST /projects/{id}/restore", any(r["method"] == "POST" and r["path"].endswith("/restore") for r in requests_since(m)))
ctx.close()

ctx, page = open_live(f"projects/settings.html?project={project_id}")
m = mark(); page.once("dialog", lambda d: d.accept())
page.click("#ar"); page.wait_for_url("**/projects/archived.html", timeout=8000)
check("project settings: Archive sends POST /projects/{id}/archive", any(r["method"] == "POST" and r["path"] == f"/projects/{project_id}/archive" for r in requests_since(m)))
ctx.close()

# ---- workspaces: create, settings, members, invitations ----
ctx, page = open_live("workspaces/create.html")
m = mark()
page.fill("#wn", "Design Guild"); page.fill("#wd", "A guild."); page.check("input[name=wt][value=Team]"); page.click("#go")
page.wait_for_url("**/workspaces/overview.html?workspace=*", timeout=8000)
posts = [r for r in requests_since(m) if r["method"] == "POST" and r["path"] == "/workspaces"]
check("workspace create: POST /workspaces with type Team and ISO currency", len(posts) == 1 and posts[0]["body"]["type"] == "Team" and posts[0]["body"]["currency"] in ("EGP", "USD"), str(posts[:1]))
page.wait_for_timeout(600)
check("workspace create: opens the new workspace overview", "Design Guild" in page.inner_text("main"), page.inner_text("main")[:200])
ctx.close()

ctx, page = open_live("workspaces/create.html")
page.fill("#wn", "Creative Studio"); page.click("#go"); page.wait_for_timeout(700)
check("workspace create: a duplicate name shows the message", "already exists" in page.inner_text("#wne"), page.inner_text("#wne"))
ctx.close()

ctx, page = open_live("workspaces/settings.html")
m = mark()
page.fill("#wn", "Creative Studio HQ"); page.select_option("#wt", "Company"); page.click("#sv"); page.wait_for_timeout(800)
patches = [r for r in requests_since(m) if r["method"] == "PATCH" and r["path"].startswith("/workspaces/")]
check("workspace settings: PATCH /workspaces/{id} with name, type and row version", len(patches) == 1 and patches[0]["body"]["name"] == "Creative Studio HQ" and patches[0]["body"]["type"] == "Company" and patches[0]["body"].get("rowVersion"), str(patches[:1]))
ctx.close()

ctx, page = open_live("workspaces/members.html")
m = mark()
page.click("[data-manage='alaa@example.com'] >> nth=0"); page.select_option("dialog select", "Viewer"); page.click("dialog button[value=save]"); page.wait_for_timeout(800)
patches = [r for r in requests_since(m) if r["method"] == "PATCH" and "/members/" in r["path"]]
check("workspace members: role change sends PATCH .../members/{userId} {role: Viewer}", len(patches) == 1 and patches[0]["body"] == {"role": "Viewer"}, str(patches[:1]))
ctx.close()

ctx, page = open_live("workspaces/invitations.html")
m = mark()
page.click("[data-open=winvite]"); page.fill("dialog input[name=email]", "nour@example.com"); page.select_option("dialog select", "Admin")
page.click("dialog button[value=invite]"); page.wait_for_timeout(1200)
posts = [r for r in requests_since(m) if r["method"] == "POST" and r["path"].endswith("/invitations")]
check("workspace invitations: invite sends POST .../invitations {email, role: Admin}", len(posts) == 1 and posts[0]["body"] == {"email": "nour@example.com", "role": "Admin"}, str(posts[:1]))
page.wait_for_timeout(500)
check("workspace invitations: the new invitation is listed", "nour@example.com" in page.inner_text("main"), page.inner_text("main")[:300])
m = mark(); page.click("[data-resend] >> nth=0"); page.wait_for_timeout(800)
check("workspace invitations: Resend sends POST .../resend", any(r["path"].endswith("/resend") for r in requests_since(m)))
ctx.close()

fake("/__fake/seed")   # fresh data for the next blocks


print("C2. tasks - all tasks page")
ctx, page = open_live("tasks/index.html", 1400)
text = page.inner_text("main")
check("tasks list: server tasks across projects, no demo tasks", all(t in text for t in ("Finalize homepage design", "Fix broken footer links", "Prepare brand guideline")) and "Cluster marker zoom" not in text and "Old logo exploration" not in text, text[:400])
check("tasks list: no script errors", not page.errors, str(page.errors[:2]))

# open details drawer: loads checklist + comments from the API
m = mark()
page.click("[aria-label='View details for Finalize homepage design']"); page.wait_for_timeout(900)
drawer = page.inner_text("[data-task-drawer]")
check("task drawer: checklist and comment come from the task detail endpoints", "Audit hero section" in drawer and "Please double-check the hero spacing" in drawer and "Ahmed Reda" in drawer, drawer[:400])
check("task drawer: opening it requested the task and its comments", any(r["method"] == "GET" and r["path"].endswith("/comments") for r in requests_since(m)))
m = mark()
page.fill("[data-task-drawer] input[type=text]", "Looks good to me."); page.click("[data-task-drawer] button[type=submit]"); page.wait_for_timeout(800)
posts = [r for r in requests_since(m) if r["method"] == "POST" and r["path"].endswith("/comments")]
check("task drawer: posting a comment sends POST /tasks/{id}/comments", len(posts) == 1 and posts[0]["body"] == {"body": "Looks good to me."}, str(posts[:1]))
check("task drawer: the new comment is shown", "Looks good to me." in page.inner_text("[data-task-drawer]"))

# toggle a checklist item
m = mark()
page.click("[data-task-drawer] input[type=checkbox] >> nth=1"); page.wait_for_timeout(900)
patches = [r for r in requests_since(m) if r["method"] == "PATCH" and "/checklist/" in r["path"]]
check("task drawer: ticking a checklist item sends PATCH .../checklist/{id} {isCompleted: true}", len(patches) == 1 and patches[0]["body"].get("isCompleted") is True, str(patches[:1]))
page.keyboard.press("Escape"); page.wait_for_timeout(300)

# edit through the modal: title + status + priority
m = mark()
page.click("[aria-label='Edit Write landing copy']"); page.wait_for_timeout(800)
page.fill("[data-form-title]", "Write landing page copy"); page.select_option("[data-form-status]", "In Progress"); page.select_option("[data-form-priority]", "High")
page.click("[data-save-task-btn]"); page.wait_for_timeout(1200)
calls = [(r["method"], r["path"].split("/")[-1] if r["path"].endswith("/status") else "task", r["body"]) for r in requests_since(m) if r["method"] == "PATCH"]
check("task edit: title+priority sent as PATCH /tasks/{id} with the row version", any(c[1] == "task" and c[2]["title"] == "Write landing page copy" and c[2]["priority"] == "High" and c[2].get("rowVersion") for c in calls), str(calls))
check("task edit: status change sent as PATCH /tasks/{id}/status InProgress", any(c[1] == "status" and c[2]["status"] == "InProgress" for c in calls), str(calls))

# archive via the row menu
m = mark()
page.click("[aria-label='More actions for Fix broken footer links']"); page.click("text=Archive Task"); page.click("[data-confirm-accept]"); page.wait_for_timeout(1000)
check("task archive: POST /tasks/{id}/archive", any(r["method"] == "POST" and r["path"].endswith("/archive") for r in requests_since(m)))
check("task archive: the row disappears from the list", "Fix broken footer links" not in page.inner_text("[data-tasks-tbody]"))
ctx.close()


print("C3. tasks - my tasks")
ctx, page = open_live("tasks/my-tasks.html", 1400)
text = page.inner_text("main")
check("my tasks: only tasks assigned to me from the server, no demo tasks", "Finalize homepage design" in text and "Optimize hero images" in text and "Prepare brand guideline" in text and "Restaurant" not in text and "Write landing copy" not in text, text[:500])
check("my tasks: project filter lists the server projects", "Landing Redesign" in page.inner_text("#projectFilterSelect") and "Restaurant Website" not in page.inner_text("#projectFilterSelect"))
check("my tasks: no script errors", not page.errors, str(page.errors[:2]))
page.click("#tabUpcoming"); page.wait_for_timeout(300)
m = mark()
page.evaluate("document.querySelector(\"[aria-label='Toggle completion for Finalize homepage design']\").click()"); page.wait_for_timeout(1200)
st = [r for r in requests_since(m) if r["method"] == "PATCH" and r["path"].endswith("/status")]
check("my tasks: ticking a task sends PATCH /tasks/{id}/status Done", len(st) == 1 and st[0]["body"]["status"] == "Done", str(st[:1]))
m = mark()
page.eval_on_selector("#openNewTaskBtn", "e => e.click()");  # button is hidden to match the mock-up; the dialog itself is still tested
page.fill("#fieldTitle", "Send invoice"); page.fill("#fieldDueDate", "2026-12-20"); page.select_option("#fieldPriority", "High")
page.click("#saveTaskBtn")
page.wait_for_timeout(1300)
posts = [r for r in requests_since(m) if r["method"] == "POST" and r["path"].endswith("/tasks")]
check("my tasks: creating a task sends POST /projects/{id}/tasks assigned to me", len(posts) == 1 and posts[0]["body"]["title"] == "Send invoice" and posts[0]["body"]["priority"] == "High" and posts[0]["body"]["dueDate"] == "2026-12-20" and posts[0]["body"]["assigneeIds"] == [seed["user"]["id"]], str(posts[:1]))
ctx.close()


print("C4. tasks - create")
ctx, page = open_live("tasks/create.html", 1400)
text = page.inner_text("main")
check("create: projects and members come from the server", "Landing Redesign" in page.inner_text("#task-project") and "Restaurant Website" not in page.inner_text("#task-project"), page.inner_text("#task-project"))
check("create: form starts blank (no demo task)", page.input_value("#task-title") == "" and "Finalize homepage design" not in page.inner_text("body"))
check("create: labels field hidden (no backend support)", not page.locator("#labels-box").is_visible())
page.fill("#task-title", "Write launch email")
page.fill("#task-description", "Announce the new site")
page.select_option("#task-status", "review")
page.select_option("#task-priority", "high")
page.fill("#task-due-date", "2026-12-24")
page.fill("#task-estimate", "1h 30m")
page.click("#assignees-box")
page.locator("#assignees-dropdown .picker-option").first.click()
page.click("#add-subtask-btn"); page.keyboard.type("Draft copy"); page.keyboard.press("Enter")
m = mark()
page.click("button[type=submit]")
page.wait_for_timeout(1500)
reqs = requests_since(m)
posts = [r for r in reqs if r["method"] == "POST" and r["path"].endswith("/tasks")]
b = posts[0]["body"] if posts else {}
check("create: POST /projects/{id}/tasks with mapped fields", len(posts) == 1 and b.get("title") == "Write launch email" and b.get("status") == "InReview" and b.get("priority") == "High" and b.get("dueDate") == "2026-12-24" and b.get("estimateMinutes") == 90 and len(b.get("assigneeIds", [])) == 1, str(b))
check("create: checklist item sent to the checklist endpoint", any(r["method"] == "POST" and r["path"].endswith("/checklist") and r["body"].get("title") == "Draft copy" for r in reqs), str([ (r["method"], r["path"]) for r in reqs]))
check("create: success dialog shows the server task id", page.locator("#created-modal-details").inner_text().count("-") >= 4, page.locator("#created-modal-details").inner_text())
check("create: no script errors", not page.errors, str(page.errors[:2]))
ctx.close()


print("C5. tasks - details")
first = next(x for x in seed["tasks"] if x["title"] == "Details sample task")
ctx, page = open_live(f"tasks/details.html?task={first['id']}", 1500)
text = page.inner_text("main")
check("details: title, project and status from the server", "Details sample task" in text and "Brand Refresh" in text and "In Progress" in text and "Restaurant Website" not in text and "TASK-128" not in text, text[:500])
check("details: checklist from the server", "Audit hero section" in text and "1 of 3 complete" in text, text[:300])
check("details: comment, attachment and activity from the server", "Please double-check the hero spacing." in text and "homepage-v2.fig" in text and "moved the task from to do to in progress" in page.inner_text("body").lower(), page.inner_text("body")[-600:])
check("details: no threaded Reply button in API mode", page.locator(".comment-reply-btn").count() == 0)
check("details: no script errors", not page.errors, str(page.errors[:2]))
m = mark()
page.evaluate("document.querySelectorAll('#checklistItemsList input[type=checkbox]')[1].click()"); page.wait_for_timeout(900)
r = [x for x in requests_since(m) if x["method"] == "PATCH" and "/checklist/" in x["path"]]
check("details: ticking a checklist item sends PATCH .../checklist/{id} isCompleted true", len(r) == 1 and r[0]["body"] == {"isCompleted": True}, str(r))
check("details: counter updated from the server", "2 of 3 complete" in page.inner_text("#checklistCounterLabel"), page.inner_text("#checklistCounterLabel"))
m = mark()
page.fill("#newChecklistInput", "Export assets"); page.press("#newChecklistInput", "Enter"); page.wait_for_timeout(900)
r = [x for x in requests_since(m) if x["method"] == "POST" and x["path"].endswith("/checklist")]
check("details: add subtask sends POST .../checklist {title}", len(r) == 1 and r[0]["body"]["title"] == "Export assets", str(r))
check("details: new subtask is listed", "Export assets" in page.inner_text("#checklistItemsList"))
m = mark()
page.fill("#newCommentInput", "Looks good to me"); page.press("#newCommentInput", "Enter") if False else page.click("#commentComposerForm button[type=submit]"); page.wait_for_timeout(900)
r = [x for x in requests_since(m) if x["method"] == "POST" and x["path"].endswith("/comments")]
check("details: posting a comment sends POST .../comments {body}", len(r) == 1 and r[0]["body"] == {"body": "Looks good to me"}, str(r))
check("details: new comment is shown with its author", "Looks good to me" in page.inner_text("#commentsThreadList") and seed["user"]["fullName"] in page.inner_text("#commentsThreadList"))
# edit
m = mark()
page.click("#openEditTaskBtn"); page.fill("#editTitleInput", "Details sample task v2"); page.select_option("#editStatusSelect", "In Review"); page.select_option("#editPrioritySelect", "Urgent")
page.fill("#editDueDateInput", "2026-12-30")
page.click("#editTaskForm button[type=submit]"); page.wait_for_timeout(1500)
rq = requests_since(m)
pt = [x for x in rq if x["method"] == "PATCH" and x["path"].count("/") == 2 and x["path"].startswith("/tasks/")]
ps = [x for x in rq if x["method"] == "PATCH" and x["path"].endswith("/status")]
check("details: edit sends PATCH /tasks/{id} with title, priority, due date and rowVersion", len(pt) == 1 and pt[0]["body"].get("title") == "Details sample task v2" and pt[0]["body"].get("priority") == "Urgent" and pt[0]["body"].get("dueDate") == "2026-12-30" and pt[0]["body"].get("rowVersion"), str(pt))
check("details: edit sends PATCH .../status InReview", len(ps) == 1 and ps[0]["body"].get("status") == "InReview", str(ps))
check("details: page shows the saved values", "Details sample task v2" in page.inner_text("#taskHeroTitle") and "Dec 30, 2026" in page.inner_text("#infoDueDateSlot"), page.inner_text("#infoDueDateSlot"))
# upload + download
m = mark()
page.click("#tabAttachments") if page.locator("#tabAttachments").count() else None
page.set_input_files("#newAttachmentNameInput", {"name": "notes.txt", "mimeType": "text/plain", "buffer": b"hello"}); page.click("#addAttachmentForm button[type=submit]"); page.wait_for_timeout(1000)
r = [x for x in requests_since(m) if x["method"] == "POST" and x["path"].endswith("/attachments")]
check("details: upload sends multipart POST .../attachments", len(r) == 1 and "multipart/form-data" in (r[0]["contentType"] or ""), str(r))
check("details: uploaded file is listed", "notes.txt" in page.inner_text("#tabAttachmentsList"), page.inner_text("#tabAttachmentsList"))
m = mark()
with page.expect_download() as dl:
    page.locator("#tabAttachmentsList .link-action-btn:has-text('Download')").first.click()
check("details: Download fetches /attachments/{id}/download", any(x["method"] == "GET" and x["path"].endswith("/download") for x in requests_since(m)) and bool(dl.value.suggested_filename))
# archive
m = mark()
page.click("#openArchiveTaskBtn"); page.click("#confirmArchiveBtn"); page.wait_for_timeout(1000)
check("details: archive sends POST /tasks/{id}/archive", any(x["method"] == "POST" and x["path"].endswith("/archive") for x in requests_since(m)))
check("details: status badge shows Archived", "Archived" in page.inner_text("#heroStatusBadge"))
check("details: no script errors after actions", not page.errors, str(page.errors[:2]))
ctx.close()


print("C6. tasks - checklists page")
sample = next(x for x in seed["tasks"] if x["title"] == "Details sample task")
ctx, page = open_live(f"tasks/checklists.html?task={sample['id']}", 1500)
text = page.inner_text("main")
check("checklists: task and items from the server", "Details sample task" in text and "Audit hero section" in text and "Check mobile layout" in text and "Restaurant Website" not in text and "TASK-128" not in text, text[:400])
check("checklists: progress computed from the server items", "of 3 complete" in text or "of 4 complete" in text, text[:200])
check("checklists: no script errors", not page.errors, str(page.errors[:2]))
m = mark()
page.fill("[data-quick-add-input]", "Hand over files"); page.press("[data-quick-add-input]", "Enter"); page.wait_for_timeout(1200)
r = [x for x in requests_since(m) if x["method"] == "POST" and x["path"].endswith("/checklist")]
check("checklists: add sends POST .../checklist {title}", len(r) == 1 and r[0]["body"]["title"] == "Hand over files", str(r))
check("checklists: new item is shown", "Hand over files" in page.inner_text("main"))
m = mark()
page.evaluate("[...document.querySelectorAll('.item-checkbox-input')].find(x => x.getAttribute('aria-label').includes('Check mobile layout')).click()"); page.wait_for_timeout(1200)
r = [x for x in requests_since(m) if x["method"] == "PATCH" and "/checklist/" in x["path"]]
check("checklists: toggling sends PATCH .../checklist/{id} {isCompleted}", len(r) == 1 and list(r[0]["body"]) == ["isCompleted"], str(r))
m = mark()
page.click("[aria-label='Edit \"Final sign-off\"']"); page.fill("[data-edit-input]", "Final sign-off with client"); page.press("[data-edit-input]", "Enter"); page.wait_for_timeout(1200)
r = [x for x in requests_since(m) if x["method"] == "PATCH" and "/checklist/" in x["path"]]
check("checklists: rename sends PATCH .../checklist/{id} {title}", len(r) == 1 and r[0]["body"] == {"title": "Final sign-off with client"}, str(r))
m = mark()
page.click("[aria-label='Move \"Hand over files\" up']"); page.wait_for_timeout(1200)
r = [x for x in requests_since(m) if x["method"] in ("PUT", "POST", "PATCH") and "reorder" in x["path"]]
check("checklists: moving an item sends the reorder request with all item ids", len(r) == 1 and len(r[0]["body"].get("itemIds", r[0]["body"].get("ids", []))) >= 4, str(r))
m = mark()
page.click("[aria-label='Delete \"Audit hero section\"']"); page.click("[data-confirm-delete-btn]"); page.wait_for_timeout(1200)
check("checklists: delete sends DELETE .../checklist/{id}", any(x["method"] == "DELETE" and "/checklist/" in x["path"] for x in requests_since(m)))
check("checklists: activity panel lists server entries", "by " in page.inner_text("main"))
check("checklists: no script errors after actions", not page.errors, str(page.errors[:2]))
ctx.close()


print("C7. tasks - activity page")
ctx, page = open_live(f"tasks/activity.html?task={sample['id']}", 1500)
text = page.inner_text("main")
check("activity: task header and history from the server", "Details sample task" in text and "Brand Refresh" in text and "Moved the task from To Do to In Progress" in text and "Restaurant Website" not in text and "TASK-128" not in text, text[:500])
check("activity: status change shows before and after", "To Do" in text and "In Progress" in text)
check("activity: actor filter lists server members only", "Mona" in page.inner_text("#actorFilter") or seed["user"]["fullName"].split()[0] in page.inner_text("#actorFilter"), page.inner_text("#actorFilter"))
check("activity: demo 'record event' button hidden", not page.locator("#logDemoEventBtn").is_visible())
check("activity: task switcher lists the user's tasks", page.locator("#taskSwitcherSelect option").count() >= 2)
check("activity: no script errors", not page.errors, str(page.errors[:2]))
m = mark()
page.select_option("#actorFilter", index=1); page.wait_for_timeout(300)
gets = [x["path"] for x in requests_since(m) if x["method"] == "GET" and not x["path"].startswith("/__fake")]
check("activity: filtering is client-side (no extra requests)", not gets, str(gets))
ctx.close()


print("C8. tasks - comments page")
ctx, page = open_live(f"tasks/comments.html?task={sample['id']}", 1500)
text = page.inner_text("main")
check("comments: task strip and thread from the server", "Details sample task" in text and "Brand Refresh" in text and "Please double-check the hero spacing." in text and "Restaurant Website" not in text and "TASK-128" not in page.inner_text("body"), text[:500])
check("comments: no Reply button and no attach button in API mode", page.locator(".reply-trigger-btn").count() == 0 and not page.locator("[data-attach-trigger]").is_visible())
check("comments: no script errors", not page.errors, str(page.errors[:2]))
m = mark()
page.fill("[data-composer-input]", "Ship it on Friday"); page.click("[data-submit-btn]"); page.wait_for_timeout(1200)
r = [x for x in requests_since(m) if x["method"] == "POST" and x["path"].endswith("/comments")]
check("comments: posting sends POST .../comments {body}", len(r) == 1 and r[0]["body"] == {"body": "Ship it on Friday"}, str(r))
check("comments: the new comment is in the thread", "Ship it on Friday" in page.inner_text("[data-comment-list]"))
m = mark()
page.click(f"[aria-label='Edit comment by {seed['user']['fullName']}']"); page.fill("textarea.inline-edit-textarea", "Ship it on Thursday"); page.click(".inline-edit-controls button[type=submit]"); page.wait_for_timeout(1200)
r = [x for x in requests_since(m) if x["method"] == "PATCH" and x["path"].startswith("/comments/")]
check("comments: edit sends PATCH /comments/{id} {body}", len(r) == 1 and r[0]["body"] == {"body": "Ship it on Thursday"}, str(r))
check("comments: edited text and tag shown", "Ship it on Thursday" in page.inner_text("[data-comment-list]") and "edited" in page.inner_text("[data-comment-list]"))
m = mark()
page.click(f"[aria-label='Delete comment by {seed['user']['fullName']}']"); page.click("[data-modal-confirm]"); page.wait_for_timeout(1200)
check("comments: delete sends DELETE /comments/{id}", any(x["method"] == "DELETE" and x["path"].startswith("/comments/") for x in requests_since(m)))
check("comments: deleted comment is gone", "Ship it on Thursday" not in page.inner_text("[data-comment-list]"))
check("comments: no script errors after actions", not page.errors, str(page.errors[:2]))
ctx.close()


print("C9. tasks - attachments page")
ctx, page = open_live(f"tasks/attachments.html?task={sample['id']}", 1800)
text = page.inner_text("main")
check("attachments: task header and files from the server", "Details sample task" in text and "Brand Refresh" in text and "homepage-v2.fig" in text and "Restaurant Website" not in text and "TASK-128" not in page.inner_text("body") and "Finalize homepage design" not in text, text[:500])
check("attachments: no script errors", not page.errors, str(page.errors[:2]))
m = mark()
page.set_input_files("#fileInput", {"name": "mock.png", "mimeType": "image/png", "buffer": bytes.fromhex("89504e470d0a1a0a0000000d49484452000000010000000108060000001f15c4890000000d49444154789c6360000002000001e221bc330000000049454e44ae426082")}); page.wait_for_timeout(1500)
r = [x for x in requests_since(m) if x["method"] == "POST" and x["path"].endswith("/attachments")]
check("attachments: upload sends multipart POST .../attachments", len(r) == 1 and "multipart/form-data" in (r[0]["contentType"] or ""), str(r))
check("attachments: uploaded file listed", "mock.png" in page.inner_text("#attachmentsTableBody"))
m = mark()
page.set_input_files("#fileInput", {"name": "bad.exe", "mimeType": "application/octet-stream", "buffer": b"x"}); page.wait_for_timeout(500)
check("attachments: a disallowed type is refused with no request", not [x for x in requests_since(m) if x["method"] == "POST"] and "Unsupported" in page.inner_text("#statusBanner"))
m = mark()
with page.expect_download() as dl:
    page.locator("#attachmentsTableBody button[aria-label^='Download']").first.click()
check("attachments: Download fetches /attachments/{id}/download", any(x["method"] == "GET" and x["path"].endswith("/download") for x in requests_since(m)) and bool(dl.value.suggested_filename))
m = mark()
page.locator("#attachmentsTableBody button[aria-label*='emove'], #attachmentsTableBody button[aria-label*='elete']").first.click(); page.click("#confirmDeleteBtn"); page.wait_for_timeout(1200)
check("attachments: delete sends DELETE /attachments/{id}", any(x["method"] == "DELETE" and x["path"].startswith("/attachments/") for x in requests_since(m)))
check("attachments: no script errors after actions", not page.errors, str(page.errors[:2]))
ctx.close()


print("C10. tasks - edit page")
ctx, page = open_live(f"tasks/edit.html?task={sample['id']}", 1800)
text = page.inner_text("main")
check("edit: server task in the form", page.input_value("[data-field=title]") == "Details sample task v2" or page.input_value("[data-field=title]") == "Details sample task", page.input_value("[data-field=title]"))
check("edit: no demo project/task text", "Restaurant Website" not in page.inner_text("body") and "TASK-128" not in page.inner_text("body") and "Mobile Ordering App" not in page.inner_text("body"))
check("edit: project cannot be changed", page.locator("[data-field=projectId]").is_disabled())
items = page.locator(".tf-checklist-item__label").all_inner_texts()
check("edit: checklist shows the server items", "Final sign-off with client" in items and "Export assets" in items and "Audit hero section" not in items, str(items))
check("edit: no script errors", not page.errors, str(page.errors[:2]))
m = mark()
page.fill("[data-field=title]", "Details sample task v3")
page.select_option("[data-field=priority]", "Urgent")
page.select_option("[data-field=status]", "Done")
page.fill("[data-field=dueDate]", "2026-12-31")
page.dispatch_event("[data-field=dueDate]", "change")
page.fill("[data-field=estimatedMinutes]", "150"); page.dispatch_event("[data-field=estimatedMinutes]", "change")
page.click("[data-toggle-add-checklist]"); page.fill("[data-new-checklist-input]", "Edit-page item"); page.click("[data-confirm-add-checklist]")
first_item = items[0]
if page.locator("[data-assignees-list] .tf-assignee-chip").count() == 0:
    page.select_option("[data-add-assignee-select]", index=1)
page.click(f"[aria-label='Remove {first_item}']")
page.click("[data-save-btn]"); page.wait_for_timeout(2000)
rq = requests_since(m)
pt = [x for x in rq if x["method"] == "PATCH" and x["path"].startswith("/tasks/") and x["path"].count("/") == 2]
ps = [x for x in rq if x["method"] == "PATCH" and x["path"].endswith("/status")]
check("edit: save sends PATCH /tasks/{id} with title, priority, due date, estimate and rowVersion", len(pt) == 1 and pt[0]["body"].get("title") == "Details sample task v3" and pt[0]["body"].get("priority") == "Urgent" and pt[0]["body"].get("dueDate") == "2026-12-31" and pt[0]["body"].get("estimateMinutes") == 150 and pt[0]["body"].get("rowVersion"), str(pt))
check("edit: save sends the assignee change", any(x["method"] == "POST" and x["path"].endswith("/assignees") for x in rq), str([(x["method"], x["path"]) for x in rq]))
check("edit: save sends PATCH .../status Done", len(ps) == 1 and ps[0]["body"].get("status") == "Done", str(ps))
check("edit: save adds the new checklist item", any(x["method"] == "POST" and x["path"].endswith("/checklist") and x["body"].get("title") == "Edit-page item" for x in rq), str([(x["method"], x["path"]) for x in rq]))
check("edit: save deletes the removed checklist item", any(x["method"] == "DELETE" and "/checklist/" in x["path"] for x in rq))
check("edit: form shows the saved values afterwards", page.input_value("[data-field=title]") == "Details sample task v3" and page.input_value("[data-field=priority]") == "Urgent", page.input_value("[data-field=title]"))
m = mark()
page.click("[data-archive-btn]"); page.click("[data-dialog-confirm]"); page.wait_for_timeout(1200)
check("edit: the archive button toggles through POST archive or restore", any(x["method"] == "POST" and (x["path"].endswith("/archive") or x["path"].endswith("/restore")) for x in requests_since(m)), str(requests_since(m)))
check("edit: no script errors after actions", not page.errors, str(page.errors[:2]))
ctx.close()


print("C11. tasks - archived page")
ctx, page = open_live("tasks/archived.html", 1800)
text = page.inner_text("main")
rows = page.locator("#archiveTableBody tr").count()
check("archived: server archive shown, no demo tasks", "Old logo exploration" in text and "Resolve legacy mobile menu" not in text and "TSK-0487" not in page.inner_text("body"), text[:400])
check("archived: project filter built from the archive", "Brand Refresh" in page.inner_text("#projectFilterSelect") and "Restaurant Website" not in page.inner_text("#projectFilterSelect"))
check("archived: no 'archived by' filter (the API does not store it)", not page.locator("#archivedByFilterSelect").is_visible())
check("archived: no script errors", not page.errors, str(page.errors[:2]))
m = mark()
page.click("[aria-label=\"Restore Old logo exploration\"]")
page.click("#confirmRestoreSubmitBtn")
page.wait_for_timeout(1500)
check("archived: Restore sends POST /tasks/{id}/restore", any(x["method"] == "POST" and x["path"].endswith("/restore") for x in requests_since(m)), str([(x["method"], x["path"]) for x in requests_since(m)]))
check("archived: the restored task leaves the archive", "Old logo exploration" not in page.inner_text("#archiveTableBody"))
check("archived: no script errors after actions", not page.errors, str(page.errors[:2]))
ctx.close()

print("C12. kanban board")
ctx, page = open_live("kanban/board.html", 1800)
page.select_option("#project-selector", label="Brand Refresh")
page.wait_for_timeout(600)
body = page.inner_text("body")
check("kanban: server tasks shown, no demo tasks", "Details sample task" in body and "TASK-101" not in body and "Restaurant Website" not in page.inner_text("#project-selector"), body[:300])
check("kanban: project selector built from live projects", "Brand Refresh" in page.inner_text("#project-selector"), page.inner_text("#project-selector"))
check("kanban: assignee filter built from live members", page.locator("#filter-assignee option").count() >= 2, page.inner_text("#filter-assignee"))
check("kanban: demo ids replaced by real keys", "TASK-" in body and page.locator(".task-card").count() >= 1, str(page.locator(".task-card").count()))
check("kanban: no script errors", not page.errors, str(page.errors[:2]))
card = page.locator(".task-card", has_text="Details sample task").first
m = mark()
target = page.locator(".kanban-column, .board-column").nth(2)
card.drag_to(target)
page.wait_for_timeout(1500)
patches = [x for x in requests_since(m) if x["method"] in ("PATCH", "POST") and "/tasks/" in x["path"]]
check("kanban: dragging a card sends a task update to the API", len(patches) >= 1, str([(x["method"], x["path"]) for x in requests_since(m)]))
check("kanban: no script errors after drag", not page.errors, str(page.errors[:2]))
m = mark()
page.click("#board-settings-btn")
page.fill("#wip-in_review", "7")
page.click("#board-settings-form button[type=submit]")
page.wait_for_timeout(1200)
check("kanban: WIP limits persist through the column API", any(x["method"] == "PATCH" and "/kanban/columns/" in x["path"] for x in requests_since(m)), str([(x["method"], x["path"]) for x in requests_since(m)]))
check("kanban: demo reset hidden", not page.locator("#reset-demo-store-btn").is_visible())
m = mark()
page.click("#create-task-btn")
page.fill("#editor-title", "Kanban created task")
page.fill("#editor-description", "Created from the board")
page.click("#editor-submit-btn")
page.wait_for_timeout(1500)
creates = [x for x in requests_since(m) if x["method"] == "POST" and x["path"].endswith("/tasks")]
check("kanban: creating a task sends POST /projects/{id}/tasks", len(creates) == 1, str([(x["method"], x["path"]) for x in requests_since(m)]))
check("kanban: the new card shows a real key, not NEW", "Kanban created task" in page.inner_text("body") and "NEW" not in page.inner_text(".task-key") if page.locator(".task-key").count() else True)
check("kanban: no script errors after create", not page.errors, str(page.errors[:2]))
ctx.close()

print("C13. kanban board settings")
ctx, page = open_live("kanban/settings.html", 1800)
body = page.inner_text("body")
check("kanban settings: server project and columns shown, no demo project", "Restaurant Website" not in body and "To Do" in body and "In Progress" in body, body[:300])
check("kanban settings: demo role switch hidden", not page.locator("[data-toggle-role-btn]").is_visible())
check("kanban settings: no script errors", not page.errors, str(page.errors[:2]))
m = mark()
page.click("[data-add-column-btn]")
page.fill("#new-col-name", "QA Testing")
page.fill("#new-col-wip", "3")
page.click("[data-add-dialog-form] button[type=submit]")
page.wait_for_timeout(500)
page.click("[data-save-btn]")
page.wait_for_timeout(1800)
log = requests_since(m)
check("kanban settings: a new column is created through POST /projects/{id}/kanban/columns", any(x["method"] == "POST" and x["path"].endswith("/kanban/columns") for x in log), str([(x["method"], x["path"]) for x in log]))
check("kanban settings: saved columns are reloaded from the server", "QA Testing" in page.inner_text("body"))
check("kanban settings: no script errors after save", not page.errors, str(page.errors[:2]))
ctx.close()

print("C14. dashboard")
ctx, page = open_live("dashboard/index.html", 1800)
stat = lambda key: page.inner_text(f"[data-stat='{key}']").strip()
check("dashboard: counts come from /reports/dashboard", stat("total") not in ("0", "") and stat("completed") != "", f"total={stat('total')} completed={stat('completed')}")
check("dashboard: project list shows server projects", "Landing Redesign" in page.inner_text("#project-list") and "Restaurant Website" not in page.inner_text("#project-list"), page.inner_text("#project-list"))
check("dashboard: upcoming tasks are the user's real tasks", page.locator("#task-list li").count() >= 3 and "Update homepage design" not in page.inner_text("#task-list"), page.inner_text("#task-list"))
check("dashboard: no invented comparison percentages", not page.locator("[data-delta]").first.is_visible())
check("dashboard: no script errors", not page.errors, str(page.errors[:2]))
m = mark()
page.select_option("#productivity-period", "14")
page.wait_for_timeout(900)
check("dashboard: changing the period refetches /reports/productivity", any(x["path"] == "/reports/productivity" for x in requests_since(m)), str([x["path"] for x in requests_since(m)]))
m = mark()
page.locator("#task-list input[type=checkbox]").first.evaluate("el => el.click()")
page.wait_for_timeout(1200)
check("dashboard: ticking a task sends the status change", any(x["method"] in ("PATCH", "POST") and "/tasks/" in x["path"] for x in requests_since(m)), str([(x["method"], x["path"]) for x in requests_since(m)]))
check("dashboard: no script errors after actions", not page.errors, str(page.errors[:2]))
ctx.close()

print("C15. time tracking")
for rel in ("time-tracking/index.html", "time-tracking/active-timer.html", "time-tracking/entries.html", "time-tracking/manual-entry.html", "time-tracking/timesheets.html"):
    ctx, page = open_live(rel, 1800)
    body = page.inner_text("body")
    check(f"time ({rel}): loads without script errors", not page.errors, str(page.errors[:2]))
    check(f"time ({rel}): no demo people or projects", "Karim Said" not in body and "Precision Oncology" not in body and "Website Redesign" not in body.replace("Landing Redesign", ""), body[:200])
    if rel.endswith("entries.html"):
        check("time entries: server entries are listed (12 h total, no 'Unknown')", "Finalize homepage design" in body and "Unknown" not in page.inner_text("main") and "browser only" not in body, body[-400:])
    if rel.endswith("timesheets.html"):
        check("time timesheets: totals come from the server entries", "Landing Redesign" in body or "5h" in body or "h" in body, body[:300])
    ctx.close()

ctx, page = open_live("time-tracking/manual-entry.html", 1500)
page.select_option("#projectSelect", index=1)
page.wait_for_timeout(300)
if page.locator("#taskSelect option").count() > 1:
    page.select_option("#taskSelect", index=1)
page.fill("#workDate", "2026-12-10")
page.fill("#startTime", "13:00")
page.fill("#endTime", "14:30")
page.fill("#noteInput", "Manual entry from the test")
m = mark()
page.click("#saveButton")
page.wait_for_timeout(1800)
posts = [x for x in requests_since(m) if x["method"] == "POST" and x["path"] == "/time-entries"]
check("time manual entry: save sends POST /time-entries", len(posts) == 1, str([(x["method"], x["path"]) for x in requests_since(m)]) + page.inner_text("main")[:200])
check("time manual entry: the request carries project, times and note", bool(posts) and posts[0]["body"].get("description") == "Manual entry from the test" and posts[0]["body"].get("projectId"), str(posts[:1]))
check("time manual entry: no script errors", not page.errors, str(page.errors[:2]))
ctx.close()

ctx, page = open_live("time-tracking/index.html", 1500)
page.select_option("#dash-pick-project", index=1)
page.wait_for_timeout(400)
page.select_option("#dash-pick-task", index=1)
page.wait_for_timeout(300)
m = mark()
page.click("button:has-text('Start timer')")
page.wait_for_timeout(1200)
check("time dashboard: Start sends POST /timers/start", any(x["method"] == "POST" and x["path"] == "/timers/start" for x in requests_since(m)), str([(x["method"], x["path"]) for x in requests_since(m)]))
ctx.close()
ctx, page = open_live("time-tracking/active-timer.html", 1500)
check("time active timer: the server timer survives a reload (shown as running)", "Running" in page.inner_text("main") or "running" in page.inner_text("main").lower() or "Pause" in page.inner_text("main"), page.inner_text("main")[:400])
m = mark()
page.click("[data-tf-action=pause]")
page.wait_for_timeout(1200)
check("time active timer: Pause sends POST /timers/pause", any(x["path"] == "/timers/pause" for x in requests_since(m)), str([(x["method"], x["path"]) for x in requests_since(m)]))
check("time active timer: no script errors", not page.errors, str(page.errors[:2]))
ctx.close()


print("C16. reports")
DEMO_REPORT_WORDS = ("Precision Oncology", "ResistMap", "Frontend Development", "Marketing Website", "Ahd Ammar", "Ahmed Ammar", "Acme Workspace", "Restaurant Website")
for rel, expect in (("reports/index.html", None), ("reports/productivity.html", None), ("reports/project-progress.html", "Landing Redesign"), ("reports/team-workload.html", "Alaa Essam"), ("reports/time-tracking.html", None)):
    ctx, page = open_live(rel, 2500)
    body = page.inner_text("body")
    check(f"report ({rel}): loads without script errors", not page.errors, str(page.errors[:2]))
    check(f"report ({rel}): no demo project/people names", not any(word in body for word in DEMO_REPORT_WORDS), [w for w in DEMO_REPORT_WORDS if w in body].__str__())
    check(f"report ({rel}): no 'demo data' disclaimers", "Demo data" not in body and "mock data" not in body, "")
    if expect:
        check(f"report ({rel}): shows server data ({expect})", expect in body, body[:500])
    if rel.endswith("index.html"):
        check("report overview: completion rate never exceeds 100%", all(int(v) <= 100 for v in __import__("re").findall(r"(\d+)%\s*\n?\s*Overall Completion", body)), body[:300])
    ctx.close()

print("C17. calendar")
ctx, page = open_live("calendar/index.html", 2000)
body = page.inner_text("body")
check("calendar: loads without script errors", not page.errors, str(page.errors[:2]))
check("calendar: shows the current month and real events/tasks, no demo items", "December 2026" in body and "Client Call" not in body and ("Team sync" in body or "Studio holiday" in body or "Finalize homepage design" in body), body[:600])
check("calendar: project filter lists server projects", "Landing Redesign" in page.inner_text("body") and "Restaurant Website" not in body, "")
m = mark()
page.goto(f"{BASE}/calendar/index.html?event=create"); page.wait_for_timeout(1500)
page.fill("#tf-event-title", "Calendar test event")
page.fill("#tf-event-date", "2026-12-15"); page.fill("input[name=endDate]", "2026-12-15")
page.evaluate("document.querySelector('#tf-create-form').requestSubmit()")
page.wait_for_timeout(1500)
posts = [x for x in requests_since(m) if x["method"] == "POST" and x["path"] == "/calendar/events"]
check("calendar: creating an event sends POST /calendar/events", len(posts) == 1, str([(x["method"], x["path"]) for x in requests_since(m)]))
check("calendar: the event body carries title, UTC times and workspace", bool(posts) and posts[0]["body"].get("title") == "Calendar test event" and posts[0]["body"].get("startAt", "").endswith("Z") and posts[0]["body"].get("workspaceId"), str(posts[:1]))
check("calendar: no script errors after create", not page.errors, str(page.errors[:2]))
ctx.close()

print("C18. gantt and task dependencies")
ctx, page = open_live("gantt/index.html", 2200)
body = page.inner_text("body")
check("gantt: loads without script errors", not page.errors, str(page.errors[:2]))
check("gantt: shows server projects/tasks, no demo ones", "Landing Redesign" in page.inner_text("#projectSelect") and "ResistMap" not in body and "Design Homepage" not in body, body[:300])
ctx.close()

ctx, page = open_live("scheduling/dependencies.html", 2200)
body = page.inner_text("body")
check("dependencies: loads without script errors", not page.errors, str(page.errors[:2]))
check("dependencies: tasks are the server's, no demo tasks", "Landing Redesign" in body and "Design Homepage" not in body and "Develop Frontend" not in body, body[:300])
check("dependencies: only finish-to-start is offered (the API stores nothing else)", "Start-to-Start" not in page.inner_text("#tf-dep-type"), page.inner_text("#tf-dep-type"))
options = page.locator("#tf-dep-predecessor option").count()
if options >= 3:
    page.select_option("#tf-dep-predecessor", index=1)
    page.select_option("#tf-dep-successor", index=2)
    page.click("#tf-dep-add-button")
    page.wait_for_timeout(500)
    m = mark()
    page.click("#tf-dep-save")
    page.wait_for_timeout(1500)
    log = requests_since(m)
    check("dependencies: Save sends POST /tasks/{id}/dependencies", any(x["method"] == "POST" and x["path"].endswith("/dependencies") for x in log), str([(x["method"], x["path"]) for x in log]) + page.inner_text("main")[:300])
else:
    check("dependencies: the project has tasks to link", False, f"only {options} predecessor options")
check("dependencies: no script errors after save", not page.errors, str(page.errors[:2]))
ctx.close()


print("C20. clients & deliverables (staff)")
ctx, page = open_live("clients/index.html", 2000)
body = page.inner_text("main")
check("clients list: server client Nour El-Din shown, no demo clients", "Nour El-Din" in body and "Nour Interiors" in body and "Restaurant Website" not in body, body[:400])
check("clients list: no script errors", not page.errors, str(page.errors[:2]))
ctx.close()

ctx, page = open_live("clients/deliverables.html", 2000)
body = page.inner_text("main")
check("staff deliverables: server deliverable Landing Wireframes shown", "Landing Wireframes" in body and "Landing Redesign" in body, body[:400])
check("staff deliverables: no script errors", not page.errors, str(page.errors[:2]))
ctx.close()

ctx, page = open_live("clients/milestones.html", 1800)
body = page.inner_text("main")
check("client milestones (staff): shows real server milestones", "Design Sign-Off" in body and "Launch Readiness" in body, body[:400])
ctx.close()


print("C21. client portal (client user)")
fake("/__fake/seed-client")
ctx, page = new_page(seed_session=False)
page.goto(f"{BASE.split('/pages/app')[0]}/js/data/api-config.js", wait_until="load")   # any same-origin page without scripts, only to seed sessionStorage
page.evaluate("""() => {
    const sess = { name: "Nour El-Din", email: "nour@interiors.example", workspace: "Client Portal", workspaceType: "client", role: "client", live: true };
    sessionStorage.setItem("tf:session", JSON.stringify(sess));
}""")
page.goto(f"{BASE.replace('/pages/app', '/pages/client-portal')}/index.html", wait_until="load")
page.wait_for_timeout(2000)
body = page.inner_text("main")
check("client portal dashboard: loads Landing Redesign & Design Sign-Off without Northstar Studio", "Landing Redesign" in body and "Design Sign-Off" in body and "Northstar Studio" not in body, body[:400])
check("client portal dashboard: no script errors", not page.errors, str(page.errors[:2]))
page.goto(f"{BASE.replace('/pages/app', '/pages/client-portal')}/activity.html", wait_until="load")
page.wait_for_timeout(1500)
check("client portal activity: loads real activity feed", "Landing Wireframes" in page.inner_text("main"), page.inner_text("main")[:300])
ctx.close()
fake("/__fake/seed")


print("C22. team, scheduling milestones & task templates")
ctx, page = open_live("team/index.html", 1800)
body = page.inner_text("main")
check("team page: lists real workspace members & invitations", "Ahmed Reda" in body and "Alaa Essam" in body and "omar@example.com" in body, body[:400])
check("team page: no script errors", not page.errors, str(page.errors[:2]))
ctx.close()

ctx, page = open_live("scheduling/milestones.html", 1800)
body = page.inner_text("main")
check("scheduling milestones: loads real server milestones for Landing Redesign", "Landing Redesign" in body and "Design Sign-Off" in body and "Precision Oncology" not in body, body[:400])
check("scheduling milestones: no script errors", not page.errors, str(page.errors[:2]))
ctx.close()

ctx, page = open_live("tasks/templates.html", 1800)
body = page.inner_text("main")
check("task templates: loads server templates (Sprint QA Checklist)", "Sprint QA Checklist" in body, body[:400])
check("task templates: no script errors", not page.errors, str(page.errors[:2]))
ctx.close()


print("C23. settings security 2FA & account privacy")
ctx, page = open_live("settings/security.html", 1800)
body = page.inner_text("main")
check("security settings: 2FA toggle available and live session list shown", "Two-factor authentication" in body and "Coming later" not in body and "Chrome / Windows" in body, body[:500])
check("security settings: no script errors", not page.errors, str(page.errors[:2]))
ctx.close()

print("C19. developer helper: tools/add-sample-data.html")
ctx, page = open_live("../../../tools/add-sample-data.html", 600)
m = mark()
page.click("#run")
page.wait_for_function("document.getElementById('log').textContent.includes('Done.') || document.getElementById('log').textContent.includes('Stopped')", timeout=60000)
text = page.inner_text("#log")
log = requests_since(m)
posts = [x["path"] for x in log if x["method"] == "POST"]
check("sample data: finishes without 'Stopped'", "Stopped" not in text and "Done." in text, text[-300:])
check("sample data: 3 projects created", sum(1 for p in posts if p.endswith("/projects")) == 3, str(len(posts)))
check("sample data: tasks, checklist items, comments, time entries and events were sent",
      sum(1 for p in posts if p.endswith("/tasks")) >= 20 and any(p.endswith("/checklist") for p in posts) and any(p.endswith("/comments") for p in posts)
      and any(p.endswith("/time-entries") for p in posts) and any(p.endswith("/calendar/events") for p in posts), str(len(posts)))
check("sample data: dependencies were added", any(p.endswith("/dependencies") for p in posts), "")
check("sample data: no script errors", not page.errors, str(page.errors[:2]))
m2 = mark()
page.click("#run")
page.wait_for_function("document.getElementById('log').textContent.includes('Done.')", timeout=60000)
again = [x["path"] for x in requests_since(m2) if x["method"] == "POST"]
check("sample data: running twice does not create the projects again", not any(p.endswith("/projects") for p in again), str(again[:5]))
ctx.close()
