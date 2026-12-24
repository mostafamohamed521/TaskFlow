/* Invitation actions stay local to the demo. */
document.addEventListener('click', event => {
    if (!event.target.closest('[data-open="winvite"]')) return;
    const dialog = document.createElement('dialog');
    dialog.className = 'workspace-invite-dialog';
    dialog.innerHTML = '<form class="modal" method="dialog"><h2>Invite Member</h2>'+
        '<label>Email address<input name="email" type="email" required placeholder="name@example.com"></label>'+
        '<label>Workspace role<select name="role"><option>Member</option><option>Admin</option><option>Viewer</option></select></label>'+
        '<p class="err" data-dialog-error role="alert"></p><div class="row"><button class="btn sm" value="cancel" formnovalidate>Cancel</button>'+
        '<button class="btn pri sm" value="invite">Invite Member</button></div></form>';
    if (LIVE) dialog.querySelector('form').addEventListener('submit', event => {
        if (event.submitter?.value !== 'invite') return;
        const form = event.target;
        if (!form.reportValidity()) return;
        event.preventDefault();
        const button = event.submitter;
        const {email, role} = Object.fromEntries(new FormData(form));
        button.disabled = true;
        TF_LIVE.inviteMember(activeWorkspace.id, email.trim(), role)
            .then(() => { dialog.dataset.done = '1'; dialog.close('invited'); location.assign('invitations.html'+location.search); })
            .catch(error => { button.disabled = false; dialog.querySelector('[data-dialog-error]').textContent = error.message; });
    });
    document.querySelector('main.tfx').append(dialog);
    dialog.addEventListener('close', () => {
        if (!LIVE && dialog.returnValue === 'invite') {
            const {email, role} = Object.fromEntries(new FormData(dialog.querySelector('form')));
            const date = new Date();
            const expires = new Date(date);
            expires.setDate(expires.getDate()+7);
            const dateLabel = value => new Intl.DateTimeFormat('en-US',{dateStyle:'medium'}).format(value);
            DB.inv.unshift({i:email.slice(0,2).toUpperCase(),n:email.split('@')[0],e:email,r:role,
                s:dateLabel(date),x:dateLabel(expires),st:'Pending'});
            save();
            location.assign('invitations.html'+location.search);
        }
        dialog.remove();
    }, {once:true});
    dialog.showModal();
});

document.addEventListener('click', event => {
    const control = event.target.closest('[data-manage]');
    if (!control) return;
    const member = DB.members.find(item => item.e === control.dataset.manage);
    if (!member || member.r === 'Owner') return;
    const dialog = document.createElement('dialog');
    dialog.className = 'workspace-invite-dialog';
    dialog.innerHTML = '<form class="modal" method="dialog"><h2>Manage Member</h2><p>'+esc(member.n)+'</p>'+
        '<label>Workspace role<select name="role"><option>Member</option><option>Admin</option><option>Viewer</option></select></label>'+
        '<p class="err" data-dialog-error role="alert"></p><div class="row">'+(LIVE?'<button class="btn dng sm" value="remove" formnovalidate>Remove</button>':'')+'<button class="btn sm" value="cancel">Cancel</button><button class="btn pri sm" value="save">Save Changes</button></div></form>';
    if (LIVE) dialog.querySelector('form').addEventListener('submit', event => {
        const action = event.submitter?.value;
        if (action !== 'save' && action !== 'remove') return;
        event.preventDefault();
        const button = event.submitter;
        const select = dialog.querySelector('select');
        const run = () => {
            button.disabled = true;
            const request = action === 'remove' ? TF_LIVE.removeMember(activeWorkspace.id, member.id) : TF_LIVE.changeMemberRole(activeWorkspace.id, member.id, select.value);
            request.then(() => {
                if (action === 'remove') DB.members.splice(DB.members.indexOf(member), 1); else member.r = select.value;
                dialog.close('applied');
                renderMembers();
            }).catch(error => { button.disabled = false; dialog.querySelector('[data-dialog-error]').textContent = error.message; });
        };
        if (action === 'remove') {
            const ask = window.tfConfirm ? window.tfConfirm : o => Promise.resolve(window.confirm(o.body || o.title));
            ask({ title: 'Remove member?', body: member.n + ' will lose access to this workspace right away.', confirmText: 'Remove', danger: true }).then(ok => { if (ok) run(); });
        } else run();
    });
    dialog.querySelector('select').value = member.r;
    document.querySelector('main.tfx').append(dialog);
    dialog.addEventListener('close', () => {
        if (!LIVE && dialog.returnValue === 'save') {
            member.r = dialog.querySelector('select').value;
            save();
            renderMembers();
        }
        dialog.remove();
    }, {once:true});
    dialog.showModal();
});
