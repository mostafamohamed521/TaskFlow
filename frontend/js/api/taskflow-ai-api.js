// TaskFlow AI API adapter: ASP.NET Core handles session, permissions, and n8n secrets.
const API_BASE = (document.querySelector('meta[name="taskflow-api-base"]')?.content || '').replace(/\/$/, '');
const MAX_WAIT_MS = 45000;
let csrfToken = null;
async function getCsrfToken() {
  if (csrfToken) return csrfToken;
  const response = await fetch(`${API_BASE}/api/v1/ai/csrf`, { credentials:'include', cache:'no-store' });
  if (!response.ok) throw new Error('Could not initialize the security token.');
  const result = await response.json();
  csrfToken = result.token;
  if (!csrfToken) throw new Error('Security token missing.');
  return csrfToken;
}
async function invokeAi(route, payload) {
  const abort = new AbortController();
  const timeout = setTimeout(() => abort.abort(), MAX_WAIT_MS);
  const csrf = await getCsrfToken();
  try {
    const res = await fetch(`${API_BASE}/api/v1/ai/${route}`, {
      method:'POST', credentials:'include', signal:abort.signal,
      headers:{'Content-Type':'application/json', ...(csrf?{'X-CSRF-TOKEN':csrf}:{})},
      body:JSON.stringify(payload)
    });
    let data;
    try { data=await res.json(); } catch { throw new Error('API returned a non-JSON response. Check the ASP.NET Core API address.'); }
    if(!res.ok || data?.success===false){
      if(res.status===401) throw new Error('Please sign in before using TaskFlow AI.');
      if(res.status===403) throw new Error('You do not have permission to use AI for this project.');
      if(res.status===501 || res.status===503) throw new Error('AI integration is not configured yet. Follow docs/ai-n8n/SETUP_AR.md.');
      throw new Error(typeof data?.message==='string'?data.message:`AI request failed (${res.status}).`);
    }
    return data?.data ?? data;
  }catch(e){if(e.name==='AbortError')throw new Error('The AI request timed out. Try again.');throw e;}
  finally{clearTimeout(timeout);}
}
export const taskFlowAiApi={generateTasks:p=>invokeAi('generate-tasks',p), projectSummary:p=>invokeAi('project-summary',p), commitTasks:p=>invokeAi('commit-tasks',p)};
