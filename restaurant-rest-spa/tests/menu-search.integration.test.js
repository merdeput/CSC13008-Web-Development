const test = require('node:test');
const assert = require('node:assert/strict');

// Opt in against a running API with the existing restaurant seed. GET requests only.
const baseUrl = process.env.MENU_SEARCH_TEST_URL;
const options = { skip: !baseUrl };

async function search(params) {
  const url = new URL('/api/menu', baseUrl);
  url.search = new URLSearchParams({ pageSize: '100', ...params });
  const response = await fetch(url, { signal: AbortSignal.timeout(15000) });
  assert.equal(response.status, 200);
  const body = await response.json();
  assert.equal(body.ok, true);
  return body.data;
}

test('named menu search modes find Vietnamese dishes with or without accents', options, async () => {
  for (const mode of ['basic', 'advanced', 'fulltext', 'fuzzy']) {
    const plain = await search({ mode, q: 'pho dac biet' });
    const accented = await search({ mode, q: 'Phở đặc biệt' });
    assert.ok(plain.items.some(dish => dish.name === 'Phở đặc biệt'), mode);
    assert.equal(plain.total, accented.total, mode);
    assert.deepEqual(plain.items.map(dish => dish.id), accented.items.map(dish => dish.id), mode);
  }
});

test('default and fuzzy menu searches tolerate typos and keep the best match first', options, async () => {
  for (const mode of [undefined, 'combined', 'fuzzy']) {
    const result = await search({ ...(mode ? { mode } : {}), q: 'pho dac biwt' });
    assert.equal(result.items[0]?.name, 'Phở đặc biệt', mode);
    assert.ok(result.items.every(dish => dish.isPublished));
  }
});

test('fuzzy search keeps category filters and pagination consistent', options, async () => {
  const all = await search({ mode: 'fuzzy', q: 'pho' });
  assert.ok(all.total > 1);
  const categoryId = all.items[0].categoryId;
  const filtered = await search({ mode: 'fuzzy', q: 'pho', categoryId });
  assert.ok(filtered.items.length > 0);
  assert.ok(filtered.items.every(dish => dish.categoryId === categoryId && dish.isPublished));
  const first = await search({ mode: 'fuzzy', q: 'pho', pageSize: '1' });
  const second = await search({ mode: 'fuzzy', q: 'pho', pageSize: '1', page: '2' });
  assert.equal(first.total, all.total);
  assert.equal(second.total, all.total);
  assert.equal(first.items[0].id, all.items[0].id);
  assert.equal(second.items[0].id, all.items[1].id);
});
