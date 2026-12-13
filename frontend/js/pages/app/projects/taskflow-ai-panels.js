import {taskFlowAiApi} from '../../../api/taskflow-ai-api.js';
const root=document.getElementById('settings-content');
if(root){
  const onCreate=location.pathname.endsWith('/projects/create.html');
  const onOverview=location.pathname.endsWith('/projects/overview.html');
  const projectId=new URLSearchParams(location.search).get('projectId')||'';
  const workspaceId=new URLSearchParams(location.search).get('workspaceId')||'';
  const panel=document.createElement('div');panel.className='tf-ai-panel';
  function el(tag,cls,text){const n=document.createElement(tag);if(cls)n.className=cls;if(text!==undefined)n.textContent=text;return n;}
  function section(label,title,description){const s=el('section','tf-ai-section'), head=el('div','tf-ai-head'),txt=el('div');txt.append(el('p','tf-ai-eyebrow',label),el('h2','tf-ai-title',title),el('p','tf-ai-subtitle',description));head.append(txt,el('span','tf-ai-tag','AI · n8n'));s.append(head);return s;}
  function button(label,kind=''){const b=el('button',`tf-ai-btn ${kind}`.trim(),label);b.type='button';return b;}
  function alert(dest,msg,isError=false){dest.replaceChildren(el('div',`tf-ai-alert${isError?' tf-ai-alert--error':''}`,msg));}
  function field(label,placeholder){const wrap=el('div','tf-ai-field'),l=el('label','',label), t=el('textarea');t.placeholder=placeholder;t.maxLength=4000;wrap.append(l,t);return {wrap,input:t};}
  if(onCreate||onOverview){
    const card=section('SMART PLANNING','AI Task Generator','Describe the work. Review suggested tasks before adding them to your project. Nothing is created automatically.');
    const f=field('Project description','Example: Build a responsive online store with authentication, products, cart and checkout.');
    const actions=el('div','tf-ai-actions'), generate=button('Generate task suggestions'),output=el('div','tf-ai-result');let drafts=[];
    actions.append(generate);card.append(f.wrap,actions,output);panel.append(card);
    generate.addEventListener('click',async()=>{
      const description=f.input.value.trim();
      if(description.length<15){alert(output,'Please describe the project in at least 15 characters.',true);return;}
      generate.disabled=true;generate.textContent='Generating suggestions…';alert(output,'Preparing task suggestions. Please review them before saving.');
      try{
        const result=await taskFlowAiApi.generateTasks({description,projectId:projectId||null,workspaceId:workspaceId||null});
        drafts=Array.isArray(result.tasks)?result.tasks.slice(0,15):[];
        if(!drafts.length)throw new Error('No valid tasks were returned.');
        const list=el('ul','tf-ai-list');output.replaceChildren();
        for(const task of drafts){const li=el('li','tf-ai-task'),cb=el('input');cb.type='checkbox';cb.checked=true;const details=el('div');details.append(el('div','tf-ai-task-name',String(task.title||'Untitled task')),el('div','tf-ai-task-desc',String(task.description||'')),el('div','tf-ai-meta',`${String(task.priority||'Medium')} priority · ${Number(task.estimatedHours)||1} estimated hours`));li.append(cb,details);list.append(li);}
        output.append(list);
        const foot=el('div','tf-ai-actions');foot.style.marginTop='13px';const copy=button('Copy selected tasks','tf-ai-btn--secondary');foot.append(copy);
        copy.onclick=async()=>{const selected=drafts.filter((_,i)=>list.children[i].querySelector('input').checked);if(!selected.length){alert(output,'Select at least one task.',true);return;}try{await navigator.clipboard.writeText(selected.map(x=>`- ${x.title}: ${x.description}`).join('\n'));copy.textContent='Copied';}catch{copy.textContent='Copy unavailable';}};
        if(onOverview){const commit=button('Create selected tasks');foot.append(commit);commit.onclick=async()=>{
          if(!projectId){const n=el('div','tf-ai-alert tf-ai-alert--error','Open a project URL with ?projectId=YOUR_PROJECT_GUID to save tasks.');output.append(n);return;}
          const selected=drafts.filter((_,i)=>list.children[i].querySelector('input').checked);
          if(!selected.length)return;
          commit.disabled=true;try{const saved=await taskFlowAiApi.commitTasks({projectId,tasks:selected});alert(output,`${saved.createdCount||selected.length} tasks created. Refresh the project to view them.`);}catch(e){alert(output,e.message,true);}finally{commit.disabled=false;}
        };}
        output.append(foot);
      }catch(e){alert(output,e.message,true);}finally{generate.disabled=false;generate.textContent='Generate task suggestions';}
    });
  }
  if(onOverview){
    const card=section('PROJECT INSIGHTS','AI Project Summary & Risk Analysis','Analyze real project data from your authorized workspace. Risks are suggestions, not guaranteed predictions.');
    const actions=el('div','tf-ai-actions'),run=button('Analyze project'),output=el('div','tf-ai-result');actions.append(run);card.append(actions,output);panel.append(card);
    run.addEventListener('click',async()=>{
      if(!projectId){alert(output,'Open the project using ?projectId=YOUR_PROJECT_GUID to analyze real project data.',true);return;}
      run.disabled=true;run.textContent='Analyzing project…';alert(output,'Retrieving project data and generating insights…');
      try{const result=await taskFlowAiApi.projectSummary({projectId});output.replaceChildren();
        output.append(el('p','tf-ai-summary',String(result.summary||'No summary available.')),el('p','tf-ai-health',`Project health: ${String(result.health||'Unknown')}`));
        const insights=el('div','tf-ai-insights');
        for(const [title,key] of [['Potential risks','risks'],['Recommended next steps','nextActions']]){
          const card=el('div','tf-ai-insight'),h=el('h4','',title),list=el('ul');
          for(const item of (Array.isArray(result[key])?result[key]:[]).slice(0,8))list.append(el('li','',String(item)));card.append(h,list);insights.append(card);
        }output.append(insights);
      }catch(e){alert(output,e.message,true);}finally{run.disabled=false;run.textContent='Analyze project';}
    });
  }
  root.append(panel);
}
