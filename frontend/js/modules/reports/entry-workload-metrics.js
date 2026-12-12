import {addDays,getWeekStartKey,toDateKey,formatHours} from '../dates/date-utils.js';
export {formatHours};
export const CLASS_LABELS = {completed:'Completed',active:'Active',dueSoon:'Due Soon',overdue:'Overdue'};
export const CLASS_ORDER = Object.keys(CLASS_LABELS);

export function classifyTask(task,today){
    if(task.completedAt || ['done','completed'].includes(task.status)) return 'completed';
    if(task.dueDate && task.dueDate<today) return 'overdue';
    if(task.dueDate && task.dueDate<=addDays(today,7)) return 'dueSoon';
    return 'active';
}

export function buildMemberRows({members,tasks,entries},{memberId,projectId,range},today){
    return members.filter(member=>memberId==='all'||memberId===member.id).map(member=>{
        const assigned = tasks.filter(task=>task.assigneeIds?.includes(member.id) &&
            (projectId==='all'||task.projectId===projectId) &&
            (!range||!task.dueDate||(task.dueDate>=range.from&&task.dueDate<=range.to)));
        const buckets=Object.fromEntries(CLASS_ORDER.map(key=>[key,{count:0,minutes:0}]));
        let estimatedMinutes=0,hasEstimates=false;
        for(const task of assigned){
            const estimate=task.estimatedMinutes ?? task.estimateMinutes;
            const bucket=buckets[classifyTask(task,today)];
            bucket.count++;
            if(Number.isFinite(estimate)){
                bucket.minutes+=estimate;
                estimatedMinutes+=estimate;
                hasEstimates=true;
            }
        }
        const loggedSeconds=filterEntries(entries,{...range,projectId,memberId:member.id}).reduce((sum,entry)=>sum+entry.durationSeconds,0);
        return {member:{...member,title:member.title??member.role,initials:member.name.split(/\s+/).slice(0,2).map(word=>word[0]).join('')},
            tasks:assigned,assigned:assigned.length,completed:buckets.completed.count,dueSoon:buckets.dueSoon.count,
            estimatedMinutes,hasEstimates,loggedSeconds,buckets};
    });
}

export function summarizeRows(rows){
    const sum=field=>rows.reduce((total,row)=>total+row[field],0);
    return {memberCount:rows.length,assignedTasks:sum('assigned'),dueSoon:sum('dueSoon'),estimatedMinutes:sum('estimatedMinutes'),
        loggedSeconds:sum('loggedSeconds'),hasEstimates:rows.some(row=>row.hasEstimates)};
}

export function findOverloadedMembers(rows){
    if(rows.length<2)return [];
    const average=rows.reduce((sum,row)=>sum+row.assigned,0)/rows.length;
    return rows.filter(row=>row.assigned>=5 && row.assigned>average*1.5);
}

export function getMaxBarTotal(rows,mode){
    return Math.max(1,...rows.map(row=>mode==='hours'?row.estimatedMinutes:row.assigned));
}

export function buildBarSegments(row,mode,max){
    return CLASS_ORDER.map(key=>{
        const value=row.buckets[key][mode==='hours'?'minutes':'count'];
        return {key,value,widthPercent:value/max*100};
    });
}

const entryDate = entry => entry.date||toDateKey(entry.startedAt);
const billable = entry => entry.isBillable ?? entry.billable;
export function filterEntries(entries,{from,to,projectId='all',memberId='all',type='all'}){
    return entries.filter(entry=>{
        const key=entryDate(entry);
        const typeMatch=type==='all'||(type==='billable'?billable(entry):!billable(entry));
        return (!from||key>=from)&&(!to||key<=to)&&(projectId==='all'||entry.projectId===projectId)&&
            (memberId==='all'||entry.memberId===memberId)&&typeMatch;
    });
}
export function summarizeEntries(entries){
    let total=0,billableSeconds=0;
    for(const entry of entries){
        total+=entry.durationSeconds;
        if(billable(entry))billableSeconds+=entry.durationSeconds;
    }
    return {total,billable:billableSeconds,nonBillable:total-billableSeconds};
}
export function groupByWeek(entries){
    const groups=new Map();
    entries.forEach(entry=>{
        const date=getWeekStartKey(entryDate(entry));
        const items=groups.get(date)||[];
        items.push(entry);
        groups.set(date,items);
    });
    return [...groups].sort(([a],[b])=>a.localeCompare(b)).map(([date,items])=>({date,...summarizeEntries(items)}));
}
export function groupByProject(entries){
    const groups=new Map();
    entries.forEach(entry=>groups.set(entry.projectId,(groups.get(entry.projectId)||0)+entry.durationSeconds));
    return [...groups].map(([projectId,seconds])=>({projectId,seconds})).sort((a,b)=>b.seconds-a.seconds);
}
export const percentOf = (value,total) => total ? Math.round(value/total*100) : 0;
export function previousRange(from,to){
    const days=Math.round((Date.parse(to)-Date.parse(from))/86400000)+1;
    return {from:addDays(from,-days),to:addDays(from,-1)};
}
export function toCsv(rows){
    return rows.map(row=>row.map(value=>`"${String(value??'').replace(/^[=+@-]/,"'$&").replaceAll('"','""')}"`).join(',')).join('\r\n');
}
