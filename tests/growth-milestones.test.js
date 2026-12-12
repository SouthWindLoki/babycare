import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

let child, base, dataDir;
const headers = { 'Content-Type': 'application/json', 'X-Today': '2026-12-11' };
async function request(path, method = 'GET', body) {
  const response = await fetch(base + path, { method, headers, body: body === undefined ? undefined : JSON.stringify(body) });
  return { status: response.status, data: await response.json() };
}
before(async () => {
  dataDir = await mkdtemp(join(tmpdir(), 'babycare-milestone-test-'));
  child = spawn(process.execPath, ['--experimental-sqlite', 'server.js'], { cwd: new URL('..', import.meta.url), env: { ...process.env, PORT: '0', DATA_DIR: dataDir }, stdio: ['ignore', 'pipe', 'pipe'] });
  base = await new Promise((resolve, reject) => {
    const timer = setTimeout(() => reject(new Error('服务启动超时')), 10000);
    child.once('exit', code => { clearTimeout(timer); reject(new Error(`服务退出 ${code}`)); });
    child.stdout.on('data', chunk => {
      const match = chunk.toString().match(/http:\/\/localhost:(\d+)/);
      if (match) { clearTimeout(timer); resolve(`http://127.0.0.1:${match[1]}`); }
    });
  });
});
after(async () => { if (child && child.exitCode === null) child.kill('SIGTERM'); await rm(dataDir, { recursive: true, force: true }); });

test('成长里程碑支持待记录主动添加、重复去重和日期修改', async () => {
  await request('/api/baby', 'PUT', { name: '小满', birthday: '2026-06-01' });
  const initial = await request('/api/growth-milestones');
  assert.equal(initial.status, 200);
  assert.deepEqual(initial.data.milestones, []);
  const added = await request('/api/growth-milestones', 'POST', { birthday: '2026-06-01', milestoneId: 'first-tooth', occurredOn: '2026-11-20' });
  assert.equal(added.status, 201);
  assert.equal(added.data.milestone.milestoneId, 'first-tooth');
  assert.equal(added.data.milestone.occurredOn, '2026-11-20');
  const duplicate = await request('/api/growth-milestones', 'POST', { birthday: '2026-06-01', milestoneId: 'first-tooth', occurredOn: '2026-11-25' });
  assert.equal(duplicate.status, 200);
  assert.equal(duplicate.data.milestones.length, 1);
  assert.equal(duplicate.data.milestone.occurredOn, '2026-11-20');
  const updated = await request('/api/growth-milestones/first-tooth', 'PUT', { occurredOn: '2026-10-31' });
  assert.equal(updated.status, 200);
  assert.equal(updated.data.milestone.occurredOn, '2026-10-31');
  assert.equal((await request('/api/growth-milestones')).data.milestones[0].occurredOn, '2026-10-31');
  const deleted = await request('/api/growth-milestones/first-tooth', 'DELETE');
  assert.equal(deleted.status, 200);
  assert.deepEqual(deleted.data.milestones, []);
  assert.equal((await request('/api/growth-milestones/first-tooth', 'DELETE')).status, 404);
  assert.equal((await request('/api/growth-milestones', 'POST', { birthday: '2026-06-01', milestoneId: 'unknown', occurredOn: '2026-11-20' })).status, 400);
  assert.equal((await request('/api/growth-milestones', 'POST', { birthday: '2026-06-01', milestoneId: 'first-mom', occurredOn: '2026-05-31' })).status, 400);
});
