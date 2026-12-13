import { getTimeContext } from '../../modules/time-tracking/time-context.js';
import { getProjects, getTasks } from '../../services/mock/mock-planning-seed.js';
import { saveTimerSession } from '../../services/mock/mock-time-entries-service.js';
import * as timer from '../../modules/time-tracking/timer-service.js';

const context = getTimeContext();
const projectList = context?.workspaceId ? getProjects(context.workspaceId) : [];
export const TASK_OPTIONS = (context?.workspaceId ? getTasks(context.workspaceId) : [])
    .filter(task => task.assigneeIds.includes(context.memberId))
    .map(task => ({
        taskId: task.id, taskTitle: task.title, projectId: task.projectId,
        projectName: projectList.find(project => project.id === task.projectId)?.name ?? ''
    }));
export const getTaskOptionById = id => TASK_OPTIONS.find(task => task.taskId === id);
export const formatTaskLabel = task => `${task.projectName} — ${task.taskTitle}`;

let review = null;
let details = {note: '', isBillable: true};
const failure = (error, field) => ({ok:false,error,field});

export function getTimerSnapshot() {
    if (!context) return null;
    const current = timer.getTimer(context.memberId);
    if (current.status === 'idle') return null;
    return {
        ...details, ...current,
        status: review ? 'review' : current.status,
        durationSeconds: review?.durationSeconds ?? timer.getElapsedSeconds(current),
        review
    };
}

export function startTimer({taskId,note,isBillable}) {
    const task = getTaskOptionById(taskId);
    if (!task) return failure('Choose a task assigned to you.','task');
    const updated = updateTimerDetails({note,isBillable});
    if (!updated.ok) return updated;
    const result = timer.startTimer({...task,...details,memberId:context.memberId,workspaceId:context.workspaceId});
    return result.ok ? result : failure('A timer is already running.');
}

export function updateTimerDetails(changes) {
    if (changes.note?.length > 500) return failure('Keep notes under 500 characters.','note');
    details = {...details,...changes};
    if (context) timer.updateTimerMetadata(context.memberId,changes);
    return {ok:true};
}

export function pauseTimer() {
    const result = timer.pauseTimer(context.memberId);
    return result.ok ? result : failure('There is no running timer to pause.');
}

export function resumeTimer() {
    const result = timer.resumeTimer(context.memberId);
    return result.ok ? result : failure('There is no paused timer to resume.');
}

export function switchTimerTask(taskId) {
    const task = getTaskOptionById(taskId);
    if (!task) return failure('Choose a valid task.');
    const result = timer.reassignTimer(context.memberId,task.projectId,task.taskId);
    return result.ok ? result : failure('There is no timer to reassign.');
}

export function beginReview() {
    if (getTimerSnapshot()?.status === 'running') pauseTimer();
    const current = getTimerSnapshot();
    if (!current?.durationSeconds) return failure('Track at least one second before saving.');
    review = {...current,endedAt:new Date().toISOString()};
    return {ok:true};
}

export function cancelReview() {
    review = null;
}

export function commitReview(changes) {
    if (!review) return failure('There is no session to save.');
    const current = timer.getTimer(context.memberId);
    if (current.status !== 'paused' || current.startedAt !== review.startedAt || current.taskId !== review.taskId) {
        return failure('The timer changed in another tab. Close this review and try again.');
    }
    const result = saveTimerSession(review,changes);
    if (!result.ok) return failure(result.message || 'The entry could not be saved.');
    timer.discardTimer(context.memberId);
    review = null;
    details = {note:'',isBillable:true};
    return result;
}