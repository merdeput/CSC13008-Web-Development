import { test, expect } from '@playwright/test';

async function mockChat(page) {
  const errors = [];
  page.on('pageerror', error => errors.push(error.message));
  page.on('console', message => { if (message.type() === 'error' && !message.text().includes('500')) errors.push(message.text()); });
  await page.route('**/api/rooms', route => route.fulfill({ json: [{ id: 'general', name: 'General' }, { id: 'web', name: 'Web' }] }));
  await page.route('**/api/rooms/*/messages*', route => route.fulfill({ json: { messages: [], hasMore: false } }));
  await page.route('**/api/uploads', route => route.fulfill({ status: 500, json: { error: 'Upload failed' } }));
  await page.routeWebSocket('**/ws', socket => {
    socket.onMessage(raw => {
      const data = JSON.parse(raw);
      if (data.type === 'join') socket.send(JSON.stringify({ type: 'joined', roomId: data.roomId }));
      if (data.type === 'send') socket.send(JSON.stringify({ type: 'ack', message: { id: data.clientKey, clientKey: data.clientKey, roomId: data.roomId, sender: data.sender, html: data.html, sequence: '1', createdAt: new Date().toISOString() } }));
    });
  });
  return errors;
}

for (const viewport of [{ width: 1440, height: 900 }, { width: 375, height: 700 }]) {
  test(`main flow at ${viewport.width}px`, async ({ page }) => {
    await page.setViewportSize(viewport);
    const errors = await mockChat(page);
    await page.goto('/');
    await expect(page.getByRole('button', { name: 'Continue' })).toBeDisabled();
    await page.getByLabel('Display name').fill('Tester');
    await page.getByRole('button', { name: 'Continue' }).click();
    if (viewport.width < 700) await page.getByRole('button', { name: 'Browse conversations' }).click();
    await page.getByRole('button', { name: 'General', exact: true }).click();
    await expect(page.getByRole('button', { name: 'Send' })).toBeDisabled();
    const editor = page.getByRole('textbox', { name: 'Write a message' });
    await editor.fill('Hello world');
    await page.getByRole('button', { name: 'Send' }).click();
    await expect(page.getByRole('main').getByText('Hello world')).toBeVisible();
    await expect(page.getByText('Sent', { exact: false })).toBeVisible();
    if (viewport.width < 700) await page.getByRole('button', { name: 'Open navigation' }).click();
    await page.getByRole('button', { name: 'Web', exact: true }).click();
    await expect(page.getByRole('heading', { name: 'Web' })).toBeVisible();
    await expect(page.getByRole('main').getByText('Hello world')).toHaveCount(0);
    await editor.fill('Keep this draft');
    await page.locator('input[type=file]').setInputFiles({ name: 'test.png', mimeType: 'image/png', buffer: Buffer.from('test') });
    await expect(page.getByText('Upload failed')).toBeVisible();
    await expect(editor).toContainText('Keep this draft');
    await expect(page.getByRole('button', { name: 'Send' })).toBeDisabled();
    await page.getByRole('button', { name: 'Remove attachment' }).click();
    await expect(editor).toContainText('Keep this draft');
    await expect(page.getByRole('button', { name: 'Send' })).toBeEnabled();
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBeTruthy();
    expect(errors).toEqual([]);
  });
}

test('room loading failure can be retried', async ({ page }) => {
  let requests = 0;
  await page.route('**/api/rooms', route => ++requests === 1 ? route.fulfill({ status: 500 }) : route.fulfill({ json: [{ id: 'general', name: 'General' }] }));
  await page.goto('/');
  await page.getByLabel('Display name').fill('Tester');
  await page.getByRole('button', { name: 'Continue' }).click();
  await expect(page.getByRole('alert')).toContainText('Could not load rooms');
  await page.getByRole('button', { name: 'Try again' }).click();
  await expect(page.getByRole('button', { name: 'General' })).toBeVisible();
});

test('image messages are grouped by time and open in a lightbox', async ({ page }) => {
  await page.route('**/api/rooms', route => route.fulfill({ json: [{id:'general',name:'General'}] }));
  await page.route('**/api/rooms/*/messages*', route => route.fulfill({ json: { hasMore:false, messages:[
    {id:'one',roomId:'general',sender:'Tester',html:'<p>Hello</p>',sequence:'1',createdAt:'2026-11-30T01:00:00Z'},
    {id:'two',roomId:'general',sender:'Tester',html:'<p></p>',image:{url:'/test-image.png'},sequence:'2',createdAt:'2026-11-30T01:10:00Z'}
  ] } }));
  await page.route('**/test-image.png', route => route.fulfill({ contentType:'image/svg+xml', body:'<svg xmlns="http://www.w3.org/2000/svg" width="20" height="10"/>' }));
  await page.routeWebSocket('**/ws', socket => socket.onMessage(raw => {const data=JSON.parse(raw);if(data.type==='join')socket.send(JSON.stringify({type:'joined',roomId:data.roomId}));}));
  await page.goto('/'); await page.getByLabel('Display name').fill('Tester'); await page.getByRole('button',{name:'Continue'}).click();
  await page.getByRole('button',{name:'General',exact:true}).click();
  await expect(page.locator('.message-row.mine .message-meta')).toHaveCount(2);
  await expect(page.locator('.message-row.mine .avatar-slot')).toHaveCount(0);
  await expect(page.locator('.editor-placeholder')).toHaveText('Message #General');
  await page.getByRole('button',{name:'Open image shared by Tester'}).click();
  await expect(page.getByRole('dialog',{name:'Image preview'})).toBeVisible();
  await page.keyboard.press('Escape'); await expect(page.getByRole('dialog')).toHaveCount(0);
});

for (const [label, tag] of [['Bullet list', 'ul'], ['Numbered list', 'ol']]) {
  test(`${label} creates multiple items and survives sending`, async ({ page }) => {
    await mockChat(page);
    await page.goto('/');
    await page.getByLabel('Display name').fill('Tester');
    await page.getByRole('button', { name: 'Continue' }).click();
    await page.getByRole('button', { name: 'General', exact: true }).click();
    const editor = page.getByRole('textbox', { name: 'Write a message' });
    await editor.fill('First item');
    await page.getByRole('button', { name: label }).click();
    await expect(editor.locator(`${tag} > li`)).toHaveCount(1);
    await editor.press('End');
    await editor.press('Enter');
    await editor.pressSequentially('Second item');
    await expect(editor.locator(`${tag} > li`)).toHaveCount(2);
    await expect(page.locator('.message-row')).toHaveCount(0);
    await page.getByRole('button', { name: 'Send' }).click();
    await expect(page.locator(`.message-row .rich ${tag} > li`)).toHaveCount(2);
  });
}

for (const label of ['Bullet list', 'Numbered list']) {
  test(`${label} hides the placeholder in an empty list`, async ({ page }) => {
    await mockChat(page);
    await page.goto('/');
    await page.getByLabel('Display name').fill('Tester');
    await page.getByRole('button', { name: 'Continue' }).click();
    await page.getByRole('button', { name: 'General', exact: true }).click();
    const editor = page.getByRole('textbox', { name: 'Write a message' });
    await editor.click();
    await expect(page.locator('.editor-placeholder')).toBeVisible();
    await page.getByRole('button', { name: label }).click();
    await expect(page.locator('.editor-placeholder')).toHaveCount(0);
    await expect(page.getByRole('button', { name: 'Send' })).toBeDisabled();
  });
}

test('room previews load before a room is opened and update from live messages', async ({ page }) => {
  const initial = {id:'old',roomId:'general',sender:'Linh',html:'<p>Earlier message</p>',sequence:'7',createdAt:'2026-11-30T01:00:00Z'};
  await page.route('**/api/rooms', route => route.fulfill({json:[{id:'general',name:'General',lastMessage:initial},{id:'web',name:'Web',lastMessage:null}]}));
  await page.route('**/api/rooms/*/messages*', route => route.fulfill({json:{messages:[],hasMore:false}}));
  await page.routeWebSocket('**/ws', socket => socket.onMessage(raw => {const data=JSON.parse(raw);if(data.type==='join'){socket.send(JSON.stringify({type:'joined',roomId:data.roomId}));socket.send(JSON.stringify({type:'message',message:{...initial,id:'new',html:'<p>Newer message</p>',sequence:'8'}}));}}));
  await page.goto('/'); await page.getByLabel('Display name').fill('Tester'); await page.getByRole('button',{name:'Continue'}).click();
  const general=page.getByRole('button',{name:'General',exact:true});
  await expect(general).toContainText('Linh: Earlier message');
  await expect(page.getByRole('button',{name:'Web',exact:true})).toContainText('No messages yet');
  await general.click(); await expect(general).toContainText('Linh: Newer message');
});

test('preloads every page of both rooms without joining them', async ({ page }) => {
  const requests=[];
  await page.route('**/api/rooms', route=>route.fulfill({json:[{id:'general',name:'General'},{id:'web',name:'Web'}]}));
  await page.route('**/api/rooms/*/messages*', route=>{
    const url=new URL(route.request().url()), room=url.pathname.split('/')[3], after=url.searchParams.get('after');
    requests.push(`${room}:${after}`);
    const message=(id,sequence,html)=>({id,roomId:room,sender:'Linh',html:`<p>${html}</p>`,sequence,createdAt:'2026-11-30T01:00:00Z'});
    const data=room==='general'&&after==='0'?{messages:[message('g1','1','First')],hasMore:true}:room==='general'?{messages:[message('g2','2','General latest')],hasMore:false}:{messages:[message('w1','3','Web latest')],hasMore:false};
    return route.fulfill({json:data});
  });
  await page.goto('/'); await page.getByLabel('Display name').fill('Tester'); await page.getByRole('button',{name:'Continue'}).click();
  await expect(page.getByRole('button',{name:'General',exact:true})).toContainText('General latest');
  await expect(page.getByRole('button',{name:'Web',exact:true})).toContainText('Web latest');
  expect(requests).toEqual(expect.arrayContaining(['general:0','general:1','web:0']));
});

test('selected text can be formatted as a link and sent', async ({ page }) => {
  await mockChat(page);
  await page.goto('/');
  await page.getByLabel('Display name').fill('Tester');
  await page.getByRole('button', { name: 'Continue' }).click();
  await page.getByRole('button', { name: 'General', exact: true }).click();
  const editor = page.getByRole('textbox', { name: 'Write a message' });
  await editor.fill('Example link');
  await editor.press('Control+A');
  page.once('dialog', dialog => dialog.accept('https://example.com'));
  await page.getByRole('button', { name: 'Add or edit link' }).click();
  await expect(editor.locator('a')).toHaveAttribute('href', 'https://example.com');
  await page.getByRole('button', { name: 'Send' }).click();
  await expect(page.locator('.message-row .rich a')).toHaveAttribute('href', 'https://example.com');
});
