import assert from 'node:assert/strict';
import { aiApi } from '../js/api/sdk/aiApi.js';

const calls = [];
const c = { post: async (...args) => { calls.push(args); return { ok: true }; } };
const ai = aiApi(c);
await ai.generateTasks('4d9193d1-a38b-421d-b65b-4552b9fd832e', 'Create a website');
await ai.projectSummary('4d9193d1-a38b-421d-b65b-4552b9fd832e');
await ai.applyTasks('4d9193d1-a38b-421d-b65b-4552b9fd832e', [{ title:'Build authentication', priority:'High', estimatedHours:8 }]);
assert.equal(calls.length, 3);
assert.equal(calls[0][0], '/ai/projects/4d9193d1-a38b-421d-b65b-4552b9fd832e/generate-tasks');
assert.deepEqual(calls[0][1], { description: 'Create a website' });
assert.equal(calls[1][0], '/ai/projects/4d9193d1-a38b-421d-b65b-4552b9fd832e/summary');
assert.deepEqual(calls[2][1].tasks[0], { title:'Build authentication', priority:'High', estimatedHours:8 });
console.log('AI SDK route and payload contract: PASS');
