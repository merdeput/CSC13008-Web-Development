export function createRefreshScheduler({ refresh, onExpired, now = Date.now, schedule = setTimeout, cancel = clearTimeout }) {
  let timer;
  let deadline = 0;
  let generation = 0;
  let pending = false;

  function stop() {
    cancel(timer);
    deadline = 0;
    generation += 1;
  }

  function arm(delay) {
    cancel(timer);
    timer = schedule(() => { void check(); }, delay);
  }

  async function check() {
    if (!deadline || pending || now() < deadline) return;
    const current = generation;
    pending = true;
    try { await refresh(); }
    catch (error) {
      if (current !== generation) return;
      if (error?.status === 401) {
        stop();
        onExpired();
      } else {
        arm(30_000);
      }
    } finally { pending = false; }
  }

  function start(expiresIn) {
    stop();
    const lifetime = Number(expiresIn) * 1000;
    if (!Number.isFinite(lifetime) || lifetime <= 0) return;
    const delay = Math.max(1000, lifetime - Math.min(60_000, lifetime / 2));
    deadline = now() + delay;
    arm(delay);
  }

  return { start, stop, check };
}
