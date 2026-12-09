import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import vm from 'node:vm';
import {
  MAKER_AUTH_METHODS,
  TYPERT_REMOTE,
  createExclusiveRunner,
  createMakerAuthApiProvider,
  invokeMakerAuth,
  normalizeMakerAuthStatus,
  resolveMakerAuthApi,
  validateTokenDraft,
} from './contract.js';
import { STYLES, createMakerTokenPanelView, definition, en, zh } from './panel.js';

const BASE_STATUS = {
  configuration: 'ready',
  configured: true,
  writable: true,
  source: 'dsh-record',
  scheduledExpiresAt: '2027-01-02T03:04:05.000Z',
  lastCheckedAt: '2026-12-08T12:00:00.000Z',
  actualStatus: 'valid',
  check: {
    checkedAt: '2026-12-08T12:00:00.000Z',
    status: 'valid',
    code: 'valid',
  },
  officialCli: { bridgeAvailable: true, configured: true, sync: 'synchronized' },
};

const React = {
  Component: class {},
  createElement: (type, props, ...children) => ({
    type,
    props: { ...(props || {}), children },
  }),
};

function translate(key, params = {}) {
  const template = zh[key] || key;
  return template.replace(/\{([a-zA-Z0-9_]+)\}/g, (_, name) => String(params[name] ?? ''));
}

function collect(node, predicate, result = []) {
  if (Array.isArray(node)) {
    for (const child of node) collect(child, predicate, result);
    return result;
  }
  if (!node || typeof node !== 'object') return result;
  if (predicate(node)) result.push(node);
  collect(node.props?.children, predicate, result);
  return result;
}

function textOf(node) {
  if (typeof node === 'string' || typeof node === 'number') return String(node);
  if (Array.isArray(node)) return node.map(textOf).join('');
  return node && typeof node === 'object' ? textOf(node.props?.children) : '';
}

const PanelView = createMakerTokenPanelView(React);
function render(overrides = {}) {
  return PanelView({
    t: translate,
    status: normalizeMakerAuthStatus(BASE_STATUS),
    draft: '',
    reveal: false,
    busy: '',
    notice: null,
    loadError: '',
    confirmingClear: false,
    inputId: 'test-token',
    onDraftChange() {},
    onToggleReveal() {},
    onSave() {},
    onClearRequest() {},
    onClearConfirm() {},
    onClearCancel() {},
    onCheck() {},
    onRetry() {},
    onStartLogin() {},
    onCancelLogin() {},
    ...overrides,
  });
}

function buttonByLabel(tree, label) {
  const matches = collect(tree, (node) => node.type === 'button').filter(
    (node) => textOf(node) === label
  );
  assert.equal(matches.length, 1, `Expected one button: ${label}`);
  return matches[0];
}

function remoteApi(overrides = {}) {
  return {
    async getStatus() {
      return { ok: true, value: { ...BASE_STATUS, ...overrides } };
    },
    async startLogin() {
      return { ok: true, value: { ...BASE_STATUS, ...overrides } };
    },
    async cancelLogin(input) {
      assert.equal(typeof input.attemptId, 'string');
      return { ok: true, value: { ...BASE_STATUS, ...overrides, login: null } };
    },
    async saveToken(input) {
      assert.equal(typeof input.token, 'string');
      return { ok: true, value: { ...BASE_STATUS, ...overrides } };
    },
    async clearToken() {
      return {
        ok: true,
        value: {
          ...BASE_STATUS,
          configured: false,
          configuration: 'missing',
          actualStatus: 'unconfigured',
          check: null,
          lastCheckedAt: null,
          ...overrides,
        },
      };
    },
    async checkNow() {
      return { ok: true, value: { ...BASE_STATUS, ...overrides } };
    },
  };
}

test('status projection accepts the real Host contract and drops secrets and raw payloads', () => {
  const status = normalizeMakerAuthStatus({
    ...BASE_STATUS,
    token: 'synthetic-secret',
    masked: 'synthetic-secret',
    raw: { token: 'synthetic-secret' },
    check: { ...BASE_STATUS.check, message: 'synthetic-secret' },
  });
  assert.equal(status.configured, true);
  assert.equal(status.actualStatus, 'valid');
  assert.equal(status.check.code, 'valid');
  assert.equal('token' in status, false);
  assert.equal('raw' in status, false);
  assert.equal('message' in status.check, false);
  assert.doesNotMatch(JSON.stringify(status), /synthetic-secret/);
  const unsafeCode = normalizeMakerAuthStatus({
    ...BASE_STATUS,
    check: { ...BASE_STATUS.check, code: 'synthetic-secret' },
  });
  assert.equal(unsafeCode.check.code, 'unknown');
  assert.doesNotMatch(JSON.stringify(unsafeCode), /synthetic-secret/);
});

test('status projection rejects malformed evidence instead of inventing a check result', () => {
  assert.throws(() => normalizeMakerAuthStatus({}), /invalid_response/);
  assert.throws(
    () => normalizeMakerAuthStatus({ ...BASE_STATUS, actualStatus: 'probably-ok' }),
    /invalid_response/
  );
  assert.throws(
    () => normalizeMakerAuthStatus({ ...BASE_STATUS, scheduledExpiresAt: 'not-a-date' }),
    /invalid_response/
  );
  assert.throws(
    () => normalizeMakerAuthStatus({ ...BASE_STATUS, check: { status: 'unknown' } }),
    /invalid_response/
  );
});

test('Token draft validation trims input and bounds length without logging it', () => {
  assert.deepEqual(validateTokenDraft('  synthetic-token  '), {
    ok: true,
    value: 'synthetic-token',
  });
  assert.deepEqual(validateTokenDraft('   '), { ok: false, key: 'tokenRequired' });
  assert.deepEqual(validateTokenDraft('x'.repeat(16_385)), { ok: false, key: 'tokenTooLong' });
});

test('exclusive runner rejects duplicate submission and resets after failure', async () => {
  let release;
  const pending = new Promise((resolve) => {
    release = resolve;
  });
  let calls = 0;
  const runner = createExclusiveRunner();
  const first = runner.run('save', async () => {
    calls += 1;
    await pending;
  });
  assert.equal(runner.active, 'save');
  assert.equal(
    await runner.run('save', async () => {
      calls += 1;
    }),
    false
  );
  assert.equal(calls, 1);
  release();
  assert.equal(await first, true);
  assert.equal(runner.active, '');
  await assert.rejects(
    runner.run('check', async () => {
      throw new Error('synthetic failure');
    })
  );
  assert.equal(runner.active, '');
});

test('Remote adapter mounts official descriptors and resolves remote.makerAuth through ctx.get', async () => {
  let mounted;
  const api = remoteApi();
  const ctx = {
    get(key) {
      if (key === 'makerAuth') return undefined;
      if (key === 'remote.makerAuth') return mounted;
      if (key === 'remote') {
        return {
          async $mount(contribution) {
            assert.equal(contribution, TYPERT_REMOTE);
            mounted = api;
            return async () => {
              mounted = undefined;
            };
          },
        };
      }
      return undefined;
    },
  };
  assert.equal(await resolveMakerAuthApi(ctx), api);
  assert.deepEqual(
    TYPERT_REMOTE.descriptors.map((item) => item.method),
    MAKER_AUTH_METHODS
  );
  const save = TYPERT_REMOTE.descriptors.find((item) => item.method === 'saveToken');
  assert.equal(save.parameters[0].wire, 'input');
  assert.equal(save.parameters[0].codec.mode, 'strict');
  const status = await invokeMakerAuth(api, 'getStatus');
  assert.equal(status.actualStatus, 'valid');
});

test('backend provider retries a missing mount and caches a resolved API', async () => {
  let attempts = 0;
  let mounted;
  const api = remoteApi();
  const acquire = createMakerAuthApiProvider({
    get(key) {
      if (key === 'remote.makerAuth') return mounted;
      if (key === 'remote') {
        return {
          async $mount() {
            attempts += 1;
            if (attempts > 1) mounted = api;
          },
        };
      }
      return undefined;
    },
  });
  assert.equal(await acquire(), null);
  assert.equal(await acquire(), api);
  assert.equal(await acquire(), api);
  assert.equal(attempts, 2);
});

test('Remote failures expose only canonical codes, never server messages', async () => {
  const api = remoteApi();
  api.getStatus = async () => ({
    ok: false,
    error: { code: 'maker/invalid-token', message: 'synthetic-secret' },
  });
  await assert.rejects(
    invokeMakerAuth(api, 'getStatus'),
    (error) => error.code === 'invalid_token' && !error.message.includes('synthetic-secret')
  );
});

test('password input never backfills Host data and show/hide switches only the new draft', () => {
  const secretStatus = {
    ...BASE_STATUS,
    token: 'synthetic-secret',
    raw: { token: 'synthetic-secret' },
  };
  const hidden = render({ status: secretStatus, draft: '' });
  const input = collect(hidden, (node) => node.type === 'input')[0];
  assert.equal(input.props.type, 'password');
  assert.equal(input.props.value, '');
  assert.equal(input.props.autoComplete, 'new-password');
  assert.doesNotMatch(JSON.stringify(input.props), /synthetic-secret/);
  const shown = render({ status: secretStatus, draft: 'new-draft', reveal: true });
  assert.equal(collect(shown, (node) => node.type === 'input')[0].props.type, 'text');
  assert.equal(textOf(buttonByLabel(hidden, translate('showToken'))), translate('showToken'));
  const toggle = buttonByLabel(hidden, translate('showToken'));
  assert.equal('kind' in toggle.props, false);
  assert.match(toggle.props.className, /dsh-maker-auth-reveal/);
  assert.ok(buttonByLabel(hidden, translate('replaceToken')));
});

test('busy state disables every control and exposes actual checking state', () => {
  const tree = render({ busy: 'check', draft: '' });
  assert.equal(tree.props['aria-busy'], true);
  for (const control of collect(tree, (node) => node.type === 'input' || node.type === 'button')) {
    assert.equal(control.props.disabled, true);
  }
  assert.match(textOf(tree), /正在检查…/);
});

test('read-only state disables save and both clear confirmation paths', () => {
  const status = { ...BASE_STATUS, writable: false };
  const tree = render({ status, draft: 'new-token', confirmingClear: true });
  assert.equal(buttonByLabel(tree, translate('replaceToken')).props.disabled, true);
  assert.equal(buttonByLabel(tree, translate('clearToken')).props.disabled, true);
  assert.equal(buttonByLabel(tree, translate('confirmClear')).props.disabled, true);
  assert.equal(buttonByLabel(tree, translate('cancel')).props.disabled, false);
});

test('missing backend leaves only a real retry action enabled', () => {
  const tree = render({ status: null, loadError: translate('backendUnavailable') });
  assert.equal(collect(tree, (node) => node.type === 'input')[0].props.disabled, true);
  assert.equal(buttonByLabel(tree, translate('retry')).props.disabled, false);
  for (const label of ['saveToken', 'checkNow']) {
    assert.equal(buttonByLabel(tree, translate(label)).props.disabled, true);
  }
});

test('unconfigured view saves a new Token and does not offer a destructive clear', () => {
  const tree = render({
    status: {
      ...BASE_STATUS,
      configured: false,
      configuration: 'missing',
      actualStatus: 'unconfigured',
      check: null,
      lastCheckedAt: null,
    },
  });
  assert.ok(buttonByLabel(tree, translate('saveToken')));
  assert.equal(
    collect(tree, (node) => node.type === 'button').some(
      (node) => textOf(node) === translate('clearToken')
    ),
    false
  );
  assert.equal(buttonByLabel(tree, translate('checkNow')).props.disabled, true);
});

test('invalid local configuration remains clearable and a missing CLI bridge is explained', () => {
  const invalid = render({
    status: {
      ...BASE_STATUS,
      configuration: 'invalid',
      configured: false,
      actualStatus: 'unconfigured',
      check: null,
      lastCheckedAt: null,
    },
  });
  assert.match(textOf(invalid), /本机记录无效/);
  assert.equal(buttonByLabel(invalid, translate('clearToken')).props.disabled, false);
  const bridge = render({
    status: {
      ...BASE_STATUS,
      writable: false,
      officialCli: { ...BASE_STATUS.officialCli, bridgeAvailable: false },
    },
  });
  assert.match(textOf(bridge), /存储桥不可用/);
  assert.equal(buttonByLabel(bridge, translate('checkNow')).props.disabled, false);
});

test('error and success notices use accessible roles', () => {
  const error = render({ notice: { kind: 'error', text: '失败' } });
  assert.ok(collect(error, (node) => node.props?.role === 'alert').length > 0);
  const success = render({ notice: { kind: 'success', text: '已保存' } });
  assert.ok(collect(success, (node) => node.props?.role === 'status').length > 0);
});

test('locale dictionaries stay aligned and cover every actual status', () => {
  assert.deepEqual(Object.keys(zh).sort(), Object.keys(en).sort());
  for (const status of [
    'unknown',
    'unconfigured',
    'valid',
    'expired',
    'invalid',
    'forbidden',
    'network-error',
    'service-error',
    'protocol-error',
  ]) {
    const tree = render({ status: { ...BASE_STATUS, actualStatus: status } });
    assert.ok(textOf(tree).length > 0);
  }
});

test('ModuleLoader factory registers only the bundle config Slot and page view', () => {
  const plugin = definition.factory((name) => {
    assert.equal(name, 'react');
    return React;
  });
  assert.equal(definition.id, 'bgd-tap-maker');
  assert.deepEqual(plugin.inject, ['slots', 'locale']);
  let slot;
  let dictionary;
  const api = remoteApi();
  const ctx = {
    get(key) {
      return key === 'makerAuth' ? api : undefined;
    },
    effect(callback) {
      return callback();
    },
    locale: {
      register(namespace, values) {
        dictionary = { namespace, values };
        return () => {};
      },
    },
    slots: {
      inject(key, callback) {
        assert.equal(key, 'plugins.bundle.config');
        return callback();
      },
      register(options, component) {
        slot = { options, component };
        return () => {};
      },
    },
  };
  assert.equal(plugin.apply(ctx), undefined);
  assert.equal(slot.options.name, 'plugins.bundle.config');
  assert.equal(slot.options.key, 'bgd-tap-maker');
  assert.equal(slot.options.locale, 'plugins.makerAuth');
  assert.deepEqual(Object.keys(dictionary.values), ['zh', 'en']);
  assert.equal(slot.component({ t: translate, view: 'summary' }), null);
  assert.ok(slot.component({ t: translate, view: 'page' }));
});

test('theme and source audit forbids browser storage, secret logging, and DSH Client imports', async () => {
  const allowedTokens = new Set([
    'bg-base',
    'bg-layer-1',
    'bg-layer-2',
    'border-l1',
    'border-l2',
    'brand-primary',
    'label-primary',
    'label-secondary',
    'state-error-primary',
    'state-success-primary',
    'state-warn-primary',
  ]);
  for (const match of STYLES.matchAll(/var\(--dsw-alias-([a-z0-9-]+)\)/giu)) {
    assert.ok(allowedTokens.has(match[1]), `Unexpected theme token ${match[0]}`);
  }
  for (const name of ['contract.js', 'panel.js']) {
    const source = await readFile(new URL(`./${name}`, import.meta.url), 'utf8');
    assert.doesNotMatch(
      source,
      /localStorage|sessionStorage|document\.body|appendChild|console\.|host\.call|ctx\.remote\.maker|@deepseek-ai\/dsh-client/
    );
  }
});

test('generated browser artifact has the real loader shape and valid syntax', async () => {
  const source = await readFile(new URL('../../client.js', import.meta.url), 'utf8');
  assert.doesNotThrow(() => new Function(source));
  let loaded;
  vm.runInNewContext(source, {
    window: {
      __ModuleLoader__: {
        load(value) {
          loaded = value;
        },
      },
    },
  });
  assert.equal(loaded.id, 'bgd-tap-maker');
  assert.equal(typeof loaded.factory, 'function');
  assert.doesNotMatch(
    source,
    /localStorage|sessionStorage|console\.|host\.call|ctx\.remote\.maker|@deepseek-ai\/dsh-client/
  );
});
