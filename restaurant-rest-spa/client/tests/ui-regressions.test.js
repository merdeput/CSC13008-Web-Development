import assert from 'node:assert/strict';
import { before, test } from 'node:test';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { MemoryRouter } from 'react-router-dom';

const require = createRequire(import.meta.url);
const { build } = require('esbuild');
let components;

before(async () => {
  const result = await build({
    stdin: {
      contents: `export { ProtectedRoute } from './auth/route-guards.jsx';
        export { MissingPage, MenuPage, ReservationPage } from './pages/public.jsx';
        export { AdminList } from './pages/admin/list.jsx';
        export { PublicShell, AdminShell } from './layouts.jsx';
        export { TotpCodeField, MfaCodeField } from './auth/mfa-code-field.jsx';`,
      resolveDir: fileURLToPath(new URL('../src', import.meta.url)),
      loader: 'jsx'
    },
    bundle: true, write: false, platform: 'node', format: 'cjs', jsx: 'automatic',
    external: ['react', 'react-dom', 'react-dom/*', 'react-router-dom'],
    plugins: [{ name: 'ui-fixtures', setup(builder) {
      builder.onLoad({ filter: /[\\/]client[\\/]src[\\/]api\.js$/ }, () => ({ contents: `
        export class ApiError extends Error {}
        export const api = async () => ({});
        export const money = value => String(value);
        export const dateTime = value => String(value);
        export const dateTimeInputs = () => ({ date: '', time: '' });
        export function useLoad(path) {
          const data = path?.includes('/categories') ? [] : path?.includes('/dishes')
            ? { items: [{ id: 'dish-1', name: 'Regression dish', price: 100, category: { name: 'Main' }, ingredients: [], isPublished: false }], total: 1, page: 1, pageCount: 1 }
            : {};
          return { data, loading: false, error: '', reload() {}, mutate() {} };
        }`, loader: 'js' }));
      builder.onLoad({ filter: /[\\/]client[\\/]src[\\/]auth[\\/]context\.jsx$/ }, () => ({ contents: `
        export const useAuth = () => ({ status: globalThis.__restaurantUiStatus || 'authenticated', user: { id: 'user-1', email: 'ui@example.test', role: globalThis.__restaurantUiRole }, logout: async () => null });`, loader: 'js' }));
    } }]
  });
  const mod = { exports: {} };
  new Function('require', 'module', 'exports', result.outputFiles[0].text)(require, mod, mod.exports);
  components = mod.exports;
});

function render(Component, props = {}, path = '/') {
  return renderToStaticMarkup(React.createElement(MemoryRouter, { initialEntries: [path] }, React.createElement(Component, props)));
}

test('menu defaults to combined search and preserves explicit search modes', () => {
  for (const path of ['/menu', '/menu?q=pho', '/menu?mode=combined&q=pho', '/menu?mode=invalid']) {
    assert.match(render(components.MenuPage, {}, path), /<option value="combined" selected="">Thông minh<\/option>/);
  }
  for (const mode of ['basic', 'advanced', 'fulltext', 'fuzzy']) {
    assert.match(render(components.MenuPage, {}, `/menu?mode=${mode}&q=pho`), new RegExp(`<option value="${mode}" selected="">`));
  }
});

test('typing in every reservation field clears only its error without crashing', () => {
  const originalUseState = React.useState;
  const fields = ['customerName', 'phone', 'email', 'date', 'time', 'guestCount', 'customerNote'];
  let state;
  let cursor;
  React.useState = () => {
    const index = cursor++;
    return [state[index], (value) => {
      state[index] = typeof value === 'function' ? value(state[index]) : value;
    }];
  };
  function controls(node, result = new Map()) {
    if (!React.isValidElement(node)) return result;
    if (node.type === 'input' || node.type === 'textarea') result.set(node.props.name, node);
    React.Children.forEach(node.props.children, child => controls(child, result));
    return result;
  }
  function renderForm() {
    cursor = 0;
    return controls(components.ReservationPage());
  }
  try {
    for (const field of fields) {
      for (const hasErrors of [false, true]) {
        const errors = hasErrors ? Object.fromEntries(fields.map(name => [name, `Invalid ${name}`])) : {};
        state = [false, hasErrors ? 'Check the form' : '', errors, ''];
        const input = renderForm().get(field);
        assert.equal(input.props['aria-invalid'], hasErrors);
        assert.doesNotThrow(() => input.props.onChange({ target: { value: 'Updated value' } }), field);
        assert.equal(state[1], '');
        assert.deepEqual(state[2], Object.fromEntries(Object.entries(errors).filter(([name]) => name !== field)));
        const updatedInput = renderForm().get(field);
        assert.equal(updatedInput.props['aria-invalid'], false);
        assert.equal(updatedInput.props['aria-describedby'], undefined);
      }
    }
  } finally {
    React.useState = originalUseState;
  }
});

test('dishes page renders its category manager and records for every permitted role', () => {
  for (const role of ['viewer', 'editor', 'admin']) {
    globalThis.__restaurantUiRole = role;
    const html = render(components.AdminList, { resource: 'dishes' }, '/admin/dishes');
    assert.match(html, /Regression dish/);
    assert.match(html, /Quản lý danh mục/);
    assert.equal(html.includes('href="/admin/dishes/new"'), role !== 'viewer');
  }
  delete globalThis.__restaurantUiRole;
});

test('public and admin navigation render a logout button with an explicit button type', () => {
  globalThis.__restaurantUiRole = 'admin';
  const publicHtml = render(components.PublicShell);
  assert.match(publicHtml, /<button class="nav-login nav-logout" type="button"[^>]*>Đăng xuất<\/button>/);
  assert.match(render(components.AdminShell, {}, '/admin'), /<button type="button"[^>]*>Đăng xuất<\/button>/);
  delete globalThis.__restaurantUiRole;
});

test('MFA defaults to six numeric squares with a separate recovery-code option', () => {
  const html = render(components.MfaCodeField, { code: '012345', setCode() {}, label: 'MFA' });
  assert.equal((html.match(/inputMode="numeric"/g) || []).length, 6);
  assert.match(html, /value="0"/);
  assert.match(html, /autoComplete="one-time-code"/);
  assert.match(html, /Dùng mã khôi phục/);
});

test('MFA input handles paste, autofill, invalid characters, backspace and arrow navigation', () => {
  const originalUseRef = React.useRef;
  let code = '';
  let focused = -1;
  const refs = { current: Array.from({ length: 6 }, (_, index) => ({ focus() { focused = index; } })) };
  React.useRef = () => refs;
  try {
    const inputs = () => components.TotpCodeField({ code, setCode(value) { code = value; }, label: 'MFA' }).props.children[1].props.children;
    let prevented = false;
    inputs()[0].props.onPaste({ preventDefault() { prevented = true; }, clipboardData: { getData: () => '012345' } });
    assert.equal(prevented, true);
    assert.equal(code, '012345');
    assert.equal(focused, 5);
    code = '';
    inputs()[0].props.onChange({ target: { value: '654321' } });
    assert.equal(code, '654321');
    inputs()[0].props.onChange({ target: { value: 'abc' } });
    assert.equal(code, '654321');
    code = '12';
    inputs()[2].props.onKeyDown({ key: 'Backspace', preventDefault() {} });
    assert.equal(code, '1');
    assert.equal(focused, 1);
    inputs()[1].props.onKeyDown({ key: 'ArrowLeft', preventDefault() {} });
    assert.equal(focused, 0);
    inputs()[0].props.onChange({ target: { value: '0' } });
    assert.equal(code, '0');
    assert.equal(focused, 1);
  } finally { React.useRef = originalUseRef; }
});


test('signed-out admin routes render the existing missing page without admin content', () => {
  globalThis.__restaurantUiStatus = 'unauthenticated';
  try {
    for (const path of ['/admin', '/admin/', '/admin/dishes', '/admin/security', '/admin?tab=overview']) {
      const html = render(components.ProtectedRoute, { children: React.createElement('p', null, 'Private admin content') }, path);
      assert.equal(html, render(components.MissingPage, {}, path));
      assert.doesNotMatch(html, /Private admin content|href="\/login"/);
    }
  } finally {
    delete globalThis.__restaurantUiStatus;
  }
});
