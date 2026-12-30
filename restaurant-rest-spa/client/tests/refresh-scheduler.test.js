import test from 'node:test';
import assert from 'node:assert/strict';
import { createRefreshScheduler } from '../src/auth/refresh-scheduler.js';

function fixture(refresh = async () => {}) {
  let time = 0;
  let callback;
  let delay;
  let expired = false;
  const scheduler = createRefreshScheduler({
    refresh, now: () => time, onExpired: () => { expired = true; },
    schedule: (fn, ms) => { callback = fn; delay = ms; return 1; },
    cancel: () => { callback = null; }
  });
  return { scheduler, advance: ms => { time += ms; }, get delay() { return delay; }, get callback() { return callback; }, get expired() { return expired; } };
}

test('refresh starts one minute before a 15-minute token expires and resumes after sleep', async () => {
  let calls = 0;
  const f = fixture(async () => { calls++; f.scheduler.start(900); });
  f.scheduler.start(900);
  assert.equal(f.delay, 840_000);
  f.advance(839_000);
  await f.scheduler.check();
  assert.equal(calls, 0);
  f.advance(100_000);
  await f.scheduler.check();
  assert.equal(calls, 1);
  assert.equal(f.delay, 840_000);
});

test('logout cancels refresh and concurrent wake events share a refresh', async () => {
  let finish;
  let calls = 0;
  const f = fixture(() => { calls++; return new Promise(resolve => { finish = resolve; }); });
  f.scheduler.start(900);
  f.advance(840_000);
  const first = f.scheduler.check();
  await f.scheduler.check();
  assert.equal(calls, 1);
  f.scheduler.stop();
  finish();
  await first;
  await f.scheduler.check();
  assert.equal(calls, 1);
  assert.equal(f.callback, null);
});

test('temporary errors retry after 30 seconds and invalid refresh sessions expire', async () => {
  const f = fixture(async () => { throw { status: 503 }; });
  f.scheduler.start(900);
  f.advance(840_000);
  await f.scheduler.check();
  assert.equal(f.delay, 30_000);
  assert.equal(f.expired, false);
  const rejected = fixture(async () => { throw { status: 401 }; });
  rejected.scheduler.start(900);
  rejected.advance(840_000);
  await rejected.scheduler.check();
  assert.equal(rejected.expired, true);
  assert.equal(rejected.callback, null);
});
