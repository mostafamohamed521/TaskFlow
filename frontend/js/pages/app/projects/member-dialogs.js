const accessCopy = {
    'Full access':'Managers can edit project details, manage members and manage all tasks.',
    Edit:'Members can view project details, collaborate on tasks, and update their assigned work.',
    View:'Viewers can read project details, tasks, and files.'
};
document.addEventListener('click',event => {
    const button = event.target.closest('[data-open="invite"],[data-open="manage"]');
    if (!button) return;
    const member = button.dataset.open==='manage' ? DB.pm[Number(button.dataset.k)] : null;
    if (member?.wr==='Owner') return;
    const dialog = document.createElement('dialog');
    dialog.className = 'project-member-dialog';
    dialog.setAttribute('aria-labelledby','project-dialog-title');
    dialog.innerHTML = '<form method="dialog"><button class="project-dialog-close" type="submit" value="cancel" formnovalidate aria-label="Close">×</button>'+
        '<h2 id="project-dialog-title" class="sec">'+ic(member?'gear':'userplus')+(member?'Manage Member':'Invite Project Member')+'</h2>'+
        '<p>'+(member?'Update the member’s role or remove them from the project.':'Send an invitation to join “'+esc(currentProject.name)+'” project.')+'</p>'+
        (member?'<div class="project-member-summary row">'+av(member.i,'lg')+'<div><strong>'+esc(member.n)+'</strong><br>'+esc(member.e)+'</div>'+pill(esc(member.wr),'b')+'</div>':
        '<label class="lb" for="project-invite-email">Email Address <span class="rq">*</span></label><input class="inp" required type="email" name="email" id="project-invite-email" placeholder="name@example.com">')+
        '<label class="lb" for="project-access-role">Role</label><select class="inp" id="project-access-role" name="access">'+(LIVE?'<option value="Full access">Manager</option>':'')+'<option value="Edit">Member</option><option value="View">Viewer</option></select>'+
        '<div class="project-role-note row">'+ic('info')+'<div><strong>Role Permissions</strong><div data-role-description></div></div></div>'+
        '<footer class="row">'+(member?'<button class="btn dng" value="remove" formnovalidate>Remove from Project</button>':'<button class="btn" value="cancel" formnovalidate>Cancel</button>')+
        '<button class="btn pri" value="save">'+ic(member?'check':'send')+(member?'Save Changes':'Send Invitation')+'</button></footer></form>';
    const form = dialog.querySelector('form');
    const access = form.elements.access;
    access.value = member?.a || 'Edit';
    const sync = () => {dialog.querySelector('[data-role-description]').textContent = accessCopy[access.value];};
    access.addEventListener('change',sync);
    sync();
    form.elements.email?.addEventListener('input',event => event.target.setCustomValidity(''));
    form.addEventListener('submit',event => {
        const action = event.submitter?.value || 'save';
        if (action==='cancel') return;
        if (LIVE) {
            event.preventDefault();
            const note = form.querySelector('[data-role-description]');
            const fail = error => { button.disabled = false; note.textContent = error.message; };
            const button = event.submitter;
            if (action==='remove') {
                const ask = window.tfConfirm ? window.tfConfirm : o => Promise.resolve(window.confirm(o.body || o.title));
                ask({ title: 'Remove from project?', body: 'This member loses access to the project right away.', confirmText: 'Remove', danger: true }).then(ok => {
                    if (!ok) return;
                    button.disabled = true;
                    TF_LIVE.removeProjectMember(currentProject.id, member.id).then(() => {
                        DB.pm.splice(DB.pm.indexOf(member),1); dialog.close('removed'); renderProjectMembers();
                    }).catch(fail);
                });
            } else if (member) {
                button.disabled = true;
                TF_LIVE.changeProjectMember(currentProject.id, member.id, access.value).then(() => {
                    member.a = access.value; dialog.close('saved'); renderProjectMembers();
                }).catch(fail);
            } else {
                const email = form.elements.email.value.trim().toLowerCase();
                const person = DB.members.find(item => item.e.toLowerCase()===email);
                if (!person) { note.textContent = 'This person is not in the workspace yet. Invite them to the workspace first, then add them here.'; return; }
                if (DB.pm.some(item => item.id===person.id)) { note.textContent = 'This person is already a project member.'; return; }
                button.disabled = true;
                TF_LIVE.addProjectMember(currentProject.id, person.id, access.value).then(() => {
                    DB.pm.push({id:person.id,i:person.i,n:person.n,e:person.e,wr:person.r,a:access.value,d:projectDate(new Date().toISOString())});
                    dialog.close('added'); renderProjectMembers();
                }).catch(fail);
            }
            return;
        }
        if (action==='remove') {
            event.preventDefault();
            const ask = window.tfConfirm ? window.tfConfirm : o => Promise.resolve(window.confirm(o.body || o.title));
            ask({ title: 'Remove from project?', body: 'This member loses access to the project right away.', confirmText: 'Remove', danger: true }).then(ok => {
                if (!ok) return;
                DB.pm.splice(DB.pm.indexOf(member),1);
                persistProject({...currentProject,m:DB.pm.map(item=>item.i)});
                dialog.close('removed');
            });
            return;
        } else if (member) {
            member.a = access.value;
        } else {
            const input = form.elements.email;
            const email = input.value.trim().toLowerCase();
            const workspaceMember = DB.members.find(item => item.e.toLowerCase()===email);
            if (DB.pm.some(item=>item.e.toLowerCase()===email)) {
                event.preventDefault();
                input.setCustomValidity('This person is already a project member.');
                input.reportValidity();
                return;
            }
            DB.projectInvitations ??= [];
            if (DB.projectInvitations.some(item=>item.projectId===currentProject.id && item.email===email)) {
                event.preventDefault();
                input.setCustomValidity('An invitation is already pending for this email.');
                input.reportValidity();
                return;
            }
            DB.projectInvitations.push({projectId:currentProject.id,email,access:access.value,status:'Pending'});
            const notice = document.getElementById('project-invite-notice');
            notice.hidden = false;
            notice.textContent = 'Demo invitation saved for '+(workspaceMember?.n || email)+'.';
        }
        if (member) persistProject({...currentProject,m:DB.pm.map(item=>item.i)});
        else save();
    });
    document.querySelector('main.tfx').append(dialog);
    dialog.addEventListener('close',()=>{
        dialog.remove();
        if (member && dialog.returnValue!=='cancel' && dialog.returnValue) renderProjectMembers();
        if (document.contains(button)) button.focus();
    },{once:true});
    dialog.showModal();
});
