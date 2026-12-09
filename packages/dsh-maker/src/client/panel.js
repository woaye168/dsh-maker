import {
  PACKAGE_NAME,
  MakerAuthClientError,
  canonicalErrorCode,
  createExclusiveRunner,
  createMakerAuthApiProvider,
  formatDateTime,
  invokeMakerAuth,
  validateTokenDraft,
} from './contract.js';

export const LOCALE_NAMESPACE = 'plugins.makerAuth';

export const zh = {
  title: '连接 TapTap 账号',
  subtitle:
    '点击「获取Token」，在打开的网页中登录并创建 Token。授权信息只保存在本机，不会显示完整 Token，也不会放进游戏源码。',
  getToken: '获取Token',
  getNewToken: '重新获取Token',
  loginWaiting: '等待网页授权…',
  loginCancel: '取消等待',
  openAuthorizationPage: '打开授权页',
  loginSuccess: '账号已连接，可以继续创建或打开游戏项目。',
  loginCancelled: '已取消本次获取，原有登录信息未改变。',
  loginExpired: '本次授权已过期或被使用，请重新获取Token。',
  loginTimeout: '等待授权超时，请重新获取Token。',
  loginUnavailable: '当前无法启动官方授权，请检查插件状态后重试。',
  loginFailed: '未能完成授权，请重试。手动输入仍然可用。',
  loginInProgress: '已有一个授权流程在等待网页操作。',
  manualTokenTitle: '手动填写 Token（可选）',
  configured: '配置状态',
  configuredYes: '已配置',
  configuredNo: '未配置',
  configuredInvalid: '本机记录无效',
  source: '配置来源',
  sourceEnvironment: '环境变量',
  sourceDshRecord: 'DSH 凭据记录',
  sourceMakerCli: 'Maker CLI',
  sourceNone: '无',
  lastChecked: '最近检查',
  neverChecked: '尚未检查',
  scheduledExpiry: '计划到期',
  noExpiry: '未提供计划到期时间',
  actualStatus: '实际检查状态',
  statusUnknown: '尚未检查或状态未知',
  statusUnconfigured: '未配置，无法检查',
  statusValid: '有效（实际检查通过）',
  statusExpired: '已过期',
  statusInvalid: '无效',
  statusForbidden: '无权限或访问受限',
  statusNetworkError: '网络错误，未能确认',
  statusServiceError: '服务错误，未能确认',
  statusProtocolError: '响应异常，未能确认',
  statusChecking: '正在检查…',
  checkCode: '检查代码：{code}',
  tokenLabel: 'Maker Token',
  tokenHelp: '输入内容只用于本次保存。保存或更换后输入框会立即清空。',
  tokenPlaceholder: '输入 Maker Token',
  replacePlaceholder: '输入新 Token 以更换；不会回填已有 Token',
  showToken: '显示 Token',
  hideToken: '隐藏 Token',
  saveToken: '保存 Token',
  replaceToken: '更换 Token',
  clearToken: '清除 Token',
  checkNow: '立即检查',
  saving: '正在保存…',
  replacing: '正在更换…',
  clearing: '正在清除…',
  checking: '正在检查…',
  loading: '正在读取鉴权状态…',
  retry: '重试连接',
  backendUnavailable: '未检测到可调用的 Host 鉴权接口。请完成 makerAuth Host 注册后重试。',
  loadError: '无法读取鉴权状态，业务操作已暂停。',
  tokenRequired: '请输入 Token。',
  tokenTooLong: 'Token 长度不能超过 16384 个字符。',
  readOnly: '当前鉴权配置为只读，保存和清除不可用。',
  bridgeUnavailableHint: '官方 CLI 存储桥不可用；保存和清除已禁用，状态读取与检查仍可使用。',
  storageBridgeUnavailable:
    '官方 CLI 存储桥不可用；为避免只写入 DSH 而造成状态不一致，本次操作未执行。',
  storageFailed: '本机鉴权存储操作失败，请重试。',
  notConfigured: '当前未配置 Token。',
  invalidToken: 'Token 格式无效或未被接受。',
  forbiddenError: 'Token 已失效、无权限或访问受限。',
  invalidResponse: 'Host 返回了无法识别的响应。',
  connectionFailed: '连接 Host 失败，请检查连接后重试。',
  saved: 'Token 已保存。',
  replaced: 'Token 已更换。',
  cleared: 'Token 已清除。',
  saveFailed: 'Token 保存失败。',
  replaceFailed: 'Token 更换失败。',
  clearFailed: 'Token 清除失败。',
  checkRequestFailed: '检查请求失败，结果未知。',
  checkValidNotice: '检查完成：Token 有效。',
  checkInvalidNotice: '检查完成：Token 当前不可用。',
  checkErrorNotice: '检查已结束，但未能确认 Token 是否有效。',
  clearConfirm: '确定清除已保存的 Maker Token？这不会撤销服务端 Token。',
  confirmClear: '确认清除',
  cancel: '取消',
  errorCode: '错误代码：{code}',
  renderError: '无法显示 Maker Token 鉴权设置。',
};

export const en = {
  title: 'Connect your TapTap account',
  subtitle:
    'Select “Get Token”, then sign in and create a Token on the official page. Credentials stay on this device; the full Token is never shown or added to your game source.',
  getToken: 'Get Token',
  getNewToken: 'Get a new Token',
  loginWaiting: 'Waiting for browser authorization…',
  loginCancel: 'Cancel waiting',
  openAuthorizationPage: 'Open authorization page',
  loginSuccess: 'Account connected. You can now create or open a game project.',
  loginCancelled: 'Authorization cancelled. Existing credentials were not changed.',
  loginExpired: 'This authorization expired or was already used. Get a new Token.',
  loginTimeout: 'Authorization timed out. Get a new Token.',
  loginUnavailable: 'Official authorization is unavailable. Check the plugin status and retry.',
  loginFailed: 'Authorization could not be completed. Retry or enter a Token manually.',
  loginInProgress: 'An authorization is already waiting for browser action.',
  manualTokenTitle: 'Enter a Token manually (optional)',
  configured: 'Configuration',
  configuredYes: 'Configured',
  configuredNo: 'Not configured',
  configuredInvalid: 'Invalid local record',
  source: 'Source',
  sourceEnvironment: 'Environment variable',
  sourceDshRecord: 'DSH credential record',
  sourceMakerCli: 'Maker CLI',
  sourceNone: 'None',
  lastChecked: 'Last checked',
  neverChecked: 'Never checked',
  scheduledExpiry: 'Scheduled expiry',
  noExpiry: 'No scheduled expiry supplied',
  actualStatus: 'Actual check status',
  statusUnknown: 'Not checked or unknown',
  statusUnconfigured: 'Not configured; cannot check',
  statusValid: 'Valid (actual check passed)',
  statusExpired: 'Expired',
  statusInvalid: 'Invalid',
  statusForbidden: 'No permission or access restricted',
  statusNetworkError: 'Network error; not confirmed',
  statusServiceError: 'Service error; not confirmed',
  statusProtocolError: 'Invalid response; not confirmed',
  statusChecking: 'Checking…',
  checkCode: 'Check code: {code}',
  tokenLabel: 'Maker Token',
  tokenHelp:
    'The input is used only for this save. It clears immediately after a save or replacement.',
  tokenPlaceholder: 'Enter a Maker Token',
  replacePlaceholder: 'Enter a new Token to replace it; the saved Token is never backfilled',
  showToken: 'Show Token',
  hideToken: 'Hide Token',
  saveToken: 'Save Token',
  replaceToken: 'Replace Token',
  clearToken: 'Clear Token',
  checkNow: 'Check now',
  saving: 'Saving…',
  replacing: 'Replacing…',
  clearing: 'Clearing…',
  checking: 'Checking…',
  loading: 'Reading authentication status…',
  retry: 'Retry connection',
  backendUnavailable:
    'No callable Host authentication API was found. Register makerAuth on the Host, then retry.',
  loadError: 'Could not read authentication status. Actions are paused.',
  tokenRequired: 'Enter a Token.',
  tokenTooLong: 'The Token must be at most 16384 characters.',
  readOnly: 'Authentication is read-only. Save and clear are unavailable.',
  bridgeUnavailableHint:
    'The official CLI storage bridge is unavailable. Save and clear are disabled; status reads and checks still work.',
  storageBridgeUnavailable:
    'The official CLI storage bridge is unavailable. Nothing was written only to DSH and misreported as synchronized.',
  storageFailed: 'The local authentication storage operation failed. Retry.',
  notConfigured: 'No Token is configured.',
  invalidToken: 'The Token format is invalid or was not accepted.',
  forbiddenError: 'The Token is expired, unauthorized, or restricted.',
  invalidResponse: 'The Host returned an unrecognized response.',
  connectionFailed: 'Could not connect to the Host. Check the connection and retry.',
  saved: 'Token saved.',
  replaced: 'Token replaced.',
  cleared: 'Token cleared.',
  saveFailed: 'Could not save the Token.',
  replaceFailed: 'Could not replace the Token.',
  clearFailed: 'Could not clear the Token.',
  checkRequestFailed: 'The check request failed; its result is unknown.',
  checkValidNotice: 'Check complete: the Token is valid.',
  checkInvalidNotice: 'Check complete: the Token is currently unusable.',
  checkErrorNotice: 'The check ended without confirming Token validity.',
  clearConfirm: 'Clear the saved Maker Token? This does not revoke it on the server.',
  confirmClear: 'Confirm clear',
  cancel: 'Cancel',
  errorCode: 'Error code: {code}',
  renderError: 'Could not display Maker Token authentication settings.',
};

const STATUS_LABELS = {
  unknown: 'statusUnknown',
  unconfigured: 'statusUnconfigured',
  valid: 'statusValid',
  expired: 'statusExpired',
  invalid: 'statusInvalid',
  forbidden: 'statusForbidden',
  'network-error': 'statusNetworkError',
  'service-error': 'statusServiceError',
  'protocol-error': 'statusProtocolError',
};

const SOURCE_LABELS = {
  environment: 'sourceEnvironment',
  'dsh-record': 'sourceDshRecord',
  'maker-cli': 'sourceMakerCli',
  none: 'sourceNone',
};

const ERROR_LABELS = {
  login_cancelled: 'loginCancelled',
  login_timeout: 'loginTimeout',
  login_failed: 'loginFailed',
  login_in_progress: 'loginInProgress',
  login_unavailable: 'loginUnavailable',
  login_expired: 'loginExpired',
  backend_unavailable: 'backendUnavailable',
  storage_bridge_unavailable: 'storageBridgeUnavailable',
  storage_failed: 'storageFailed',
  read_only: 'readOnly',
  not_configured: 'notConfigured',
  invalid_token: 'invalidToken',
  forbidden: 'forbiddenError',
  invalid_response: 'invalidResponse',
  connection_failed: 'connectionFailed',
};

export function authErrorFeedback(error, t, fallbackKey) {
  const code = canonicalErrorCode(error);
  const key = ERROR_LABELS[code] || fallbackKey;
  return `${t(key)} ${t('errorCode', { code })}`;
}

function statusText(status, busy, t) {
  if (busy === 'check') return t('statusChecking');
  return t(STATUS_LABELS[status?.actualStatus] || 'statusUnknown');
}

function statusTone(status, busy) {
  if (busy === 'check') return 'ongoing';
  if (status?.actualStatus === 'valid') return 'success';
  if (['expired', 'invalid', 'forbidden'].includes(status?.actualStatus)) return 'error';
  if (['network-error', 'service-error', 'protocol-error'].includes(status?.actualStatus))
    return 'warn';
  return 'muted';
}

/** Presentational view: React elements only, no DOM reads/writes or hooks. */
export function createMakerTokenPanelView(React) {
  const h = React.createElement;

  function actionButton({ kind, className = '', type = 'button', ...props }, label) {
    return h(
      'button',
      {
        ...props,
        type,
        className: `dsh-maker-auth-button${kind === 'primary' ? ' dsh-maker-auth-primary' : ''}${kind === 'danger' ? ' dsh-maker-auth-danger' : ''}${className ? ` ${className}` : ''}`,
      },
      label
    );
  }

  function statusRow(label, value, tone = 'muted', valueProps = {}) {
    return h(
      'div',
      { className: 'dsh-maker-auth-status-row', key: label },
      h('dt', null, label),
      h('dd', { ...valueProps, className: `dsh-maker-auth-tone-${tone}` }, value)
    );
  }

  return function MakerTokenPanelView(props) {
    const {
      t,
      status,
      draft,
      reveal,
      busy,
      notice,
      loadError,
      confirmingClear,
      inputId,
      onDraftChange,
      onToggleReveal,
      onSave,
      onClearRequest,
      onClearConfirm,
      onClearCancel,
      onCheck,
      onRetry,
      onStartLogin,
      onCancelLogin,
    } = props;
    const disabled = Boolean(busy) || !status;
    const inputDisabled = disabled || !status.writable;
    const configured = status?.configured === true;
    const invalidConfiguration = status?.configuration === 'invalid';
    const canClear = configured || invalidConfiguration;
    const checkedAt = status?.lastCheckedAt || status?.check?.checkedAt || null;
    const checkCode =
      status?.check?.code && status.check.code !== 'valid'
        ? t('checkCode', { code: status.check.code })
        : null;
    const actualValue = statusText(status, busy, t);
    const primaryText =
      busy === 'save'
        ? t(configured ? 'replacing' : 'saving')
        : t(configured ? 'replaceToken' : 'saveToken');
    const sourceText = status
      ? `${t(SOURCE_LABELS[status.source] || 'sourceNone')}${status.environmentVariable ? ` (${status.environmentVariable})` : ''}`
      : '—';

    return h(
      'section',
      {
        className: 'dsh-maker-auth-root',
        'aria-busy': Boolean(busy),
        'aria-labelledby': `${inputId}-title`,
      },
      h('style', null, STYLES),
      h(
        'header',
        { className: 'dsh-maker-auth-header' },
        h('h2', { id: `${inputId}-title`, className: 'dsh-maker-auth-title' }, t('title')),
        h('p', { className: 'dsh-maker-auth-subtitle' }, t('subtitle'))
      ),
      notice
        ? h(
            'div',
            {
              className: `dsh-maker-auth-notice dsh-maker-auth-notice-${notice.kind}`,
              role: notice.kind === 'error' ? 'alert' : 'status',
              'aria-live': notice.kind === 'error' ? 'assertive' : 'polite',
            },
            notice.text
          )
        : null,
      loadError
        ? h(
            'div',
            { className: 'dsh-maker-auth-unavailable', role: 'alert' },
            h('p', null, loadError),
            actionButton({ disabled: Boolean(busy), onClick: onRetry }, t('retry'))
          )
        : null,
      h(
        'dl',
        { className: 'dsh-maker-auth-status-list' },
        statusRow(
          t('configured'),
          status
            ? t(
                invalidConfiguration
                  ? 'configuredInvalid'
                  : configured
                    ? 'configuredYes'
                    : 'configuredNo'
              )
            : '—',
          status ? (invalidConfiguration ? 'error' : configured ? 'success' : 'muted') : 'muted'
        ),
        statusRow(t('source'), sourceText),
        statusRow(t('lastChecked'), formatDateTime(checkedAt) || t('neverChecked')),
        statusRow(
          t('scheduledExpiry'),
          formatDateTime(status?.scheduledExpiresAt) || t('noExpiry')
        ),
        statusRow(
          t('actualStatus'),
          checkCode ? `${actualValue} (${checkCode})` : actualValue,
          statusTone(status, busy),
          { role: 'status', 'aria-live': 'polite' }
        )
      ),
      status && !status.bridgeAvailable
        ? h(
            'p',
            { className: 'dsh-maker-auth-readonly', role: 'status' },
            t('bridgeUnavailableHint')
          )
        : status && !status.writable
          ? h('p', { className: 'dsh-maker-auth-readonly' }, t('readOnly'))
          : null,
      !status && !loadError
        ? h('p', { className: 'dsh-maker-auth-loading', role: 'status' }, t('loading'))
        : null,
      h(
        'div',
        { className: 'dsh-maker-auth-actions' },
        actionButton(
          {
            kind: 'primary',
            disabled: disabled || !status?.writable || Boolean(status?.login),
            onClick: onStartLogin,
            'aria-busy': Boolean(status?.login),
          },
          status?.login ? t('loginWaiting') : t(configured ? 'getNewToken' : 'getToken')
        ),
        status?.login
          ? h(
              React.Fragment,
              null,
              actionButton({ onClick: onCancelLogin }, t('loginCancel')),
              h(
                'a',
                {
                  className: 'dsh-maker-auth-authorize-link',
                  href: status.login.authorizeUrl,
                  target: '_blank',
                  rel: 'noopener noreferrer',
                },
                t('openAuthorizationPage')
              )
            )
          : null
      ),
      h(
        'form',
        {
          className: 'dsh-maker-auth-form',
          autoComplete: 'off',
          onSubmit: (event) => {
            event.preventDefault();
            onSave();
          },
        },
        h(
          'div',
          { className: 'dsh-maker-auth-field' },
          h(
            'label',
            { htmlFor: inputId, className: 'dsh-maker-auth-label' },
            t('manualTokenTitle')
          ),
          h(
            'div',
            { className: 'dsh-maker-auth-input-row' },
            h('input', {
              id: inputId,
              className: 'dsh-maker-auth-input',
              // Only the newly typed draft is controlled. Saved Host data has no token field.
              type: reveal ? 'text' : 'password',
              value: draft,
              placeholder: t(configured ? 'replacePlaceholder' : 'tokenPlaceholder'),
              autoComplete: 'new-password',
              autoCapitalize: 'none',
              autoCorrect: 'off',
              spellCheck: false,
              maxLength: 16_384,
              required: true,
              disabled: inputDisabled,
              'aria-describedby': `${inputId}-hint`,
              onChange: (event) => onDraftChange(event.currentTarget.value),
            }),
            actionButton(
              {
                className: 'dsh-maker-auth-reveal',
                disabled: inputDisabled,
                onClick: onToggleReveal,
                'aria-pressed': reveal,
                'aria-controls': inputId,
              },
              t(reveal ? 'hideToken' : 'showToken')
            )
          ),
          h('p', { id: `${inputId}-hint`, className: 'dsh-maker-auth-hint' }, t('tokenHelp'))
        ),
        h(
          'div',
          { className: 'dsh-maker-auth-actions' },
          actionButton(
            {
              kind: 'primary',
              type: 'submit',
              disabled: inputDisabled || !draft.trim(),
              onClick: undefined,
            },
            primaryText
          ),
          canClear
            ? actionButton(
                {
                  kind: 'danger',
                  disabled: disabled || !status.writable,
                  onClick: onClearRequest,
                },
                busy === 'clear' ? t('clearing') : t('clearToken')
              )
            : null,
          actionButton(
            {
              disabled: disabled || !configured,
              onClick: onCheck,
            },
            busy === 'check' ? t('checking') : t('checkNow')
          )
        )
      ),
      confirmingClear && canClear
        ? h(
            'div',
            {
              className: 'dsh-maker-auth-confirm',
              role: 'group',
              'aria-live': 'polite',
              'aria-label': t('clearToken'),
            },
            h('p', null, t('clearConfirm')),
            h(
              'div',
              { className: 'dsh-maker-auth-actions' },
              actionButton(
                {
                  kind: 'danger',
                  disabled: Boolean(busy) || !status.writable,
                  onClick: onClearConfirm,
                },
                busy === 'clear' ? t('clearing') : t('confirmClear')
              ),
              actionButton({ disabled: Boolean(busy), onClick: onClearCancel }, t('cancel'))
            )
          )
        : null
    );
  };
}

export function createMakerTokenSettings(React) {
  const h = React.createElement;
  const PanelView = createMakerTokenPanelView(React);

  return function MakerTokenSettings({ acquireApi, t }) {
    const inputId = `maker-auth-${React.useId()}`;
    const mounted = React.useRef(false);
    const apiRef = React.useRef(null);
    const runnerRef = React.useRef(null);
    const [status, setStatus] = React.useState(null);
    const [draft, setDraft] = React.useState('');
    const [reveal, setReveal] = React.useState(false);
    const [busy, setBusy] = React.useState('');
    const [notice, setNotice] = React.useState(null);
    const [loadError, setLoadError] = React.useState('');
    const [confirmingClear, setConfirmingClear] = React.useState(false);

    if (runnerRef.current === null) {
      runnerRef.current = createExclusiveRunner((key) => {
        if (mounted.current) setBusy(key);
      });
    }

    const reload = React.useCallback(async () => {
      await runnerRef.current.run('load', async () => {
        try {
          const api = await acquireApi();
          if (!api) throw new MakerAuthClientError('backend_unavailable');
          if (!mounted.current) return;
          apiRef.current = api;
          const next = await invokeMakerAuth(api, 'getStatus');
          if (!mounted.current) return;
          setStatus(next);
          setLoadError('');
        } catch (error) {
          if (mounted.current) setLoadError(authErrorFeedback(error, t, 'loadError'));
        }
      });
    }, [acquireApi, t]);

    React.useEffect(() => {
      mounted.current = true;
      void reload();
      return () => {
        mounted.current = false;
      };
    }, [reload]);

    React.useEffect(() => {
      const attemptId = status?.login?.attemptId;
      if (!attemptId) return undefined;
      let stopped = false;
      async function poll() {
        try {
          const api = await requireApi();
          const next = await invokeMakerAuth(api, 'getStatus');
          if (stopped || next.login?.attemptId === attemptId) return;
          if (next.login) return;
          setStatus(next);
          if (next.configured) {
            setNotice({ kind: 'success', text: t('loginSuccess') });
          } else if (next.loginError) {
            setNotice({
              kind: next.loginError === 'login-cancelled' ? 'info' : 'error',
              text: authErrorFeedback(next.loginError, t, 'loginFailed'),
            });
          }
        } catch (error) {
          if (!stopped)
            setNotice({ kind: 'error', text: authErrorFeedback(error, t, 'loginFailed') });
        }
      }
      const timer = setInterval(() => {
        void poll();
      }, 2_000);
      return () => {
        stopped = true;
        clearInterval(timer);
      };
    }, [status?.login?.attemptId, t]);

    async function requireApi() {
      const api = apiRef.current || (await acquireApi());
      if (!api) throw new MakerAuthClientError('backend_unavailable');
      return api;
    }

    async function startLogin() {
      if (!status?.writable || status.login || runnerRef.current.active) return;
      await runnerRef.current.run('login', async () => {
        if (mounted.current) {
          setNotice(null);
          setConfirmingClear(false);
        }
        try {
          const api = await requireApi();
          const next = await invokeMakerAuth(api, 'startLogin');
          if (!mounted.current) return;
          setStatus(next);
          setLoadError('');
          if (next.configured && !next.login)
            setNotice({ kind: 'success', text: t('loginSuccess') });
        } catch (error) {
          if (mounted.current) {
            const code = canonicalErrorCode(error);
            setNotice({
              kind: code === 'login_cancelled' ? 'info' : 'error',
              text: authErrorFeedback(error, t, 'loginFailed'),
            });
          }
        }
      });
    }

    async function cancelLogin() {
      if (runnerRef.current.active !== 'login') return;
      try {
        const api = await requireApi();
        const next = await invokeMakerAuth(api, 'cancelLogin', {
          attemptId: status.login?.attemptId,
        });
        if (mounted.current) setStatus(next);
      } catch (error) {
        if (mounted.current)
          setNotice({ kind: 'error', text: authErrorFeedback(error, t, 'loginFailed') });
      }
    }

    async function save() {
      if (!status || !status.writable || runnerRef.current.active) return;
      const validated = validateTokenDraft(draft);
      if (!validated.ok) {
        setNotice({ kind: 'error', text: t(validated.key) });
        return;
      }
      const replacing = status.configured;
      await runnerRef.current.run('save', async () => {
        if (mounted.current) {
          // Do not retain or backfill the secret while the request is in flight.
          setDraft('');
          setReveal(false);
          setNotice(null);
          setConfirmingClear(false);
        }
        try {
          const api = await requireApi();
          const next = await invokeMakerAuth(api, 'saveToken', { token: validated.value });
          if (!mounted.current) return;
          setStatus(next);
          setLoadError('');
          setNotice({ kind: 'success', text: t(replacing ? 'replaced' : 'saved') });
        } catch (error) {
          if (mounted.current)
            setNotice({
              kind: 'error',
              text: authErrorFeedback(error, t, replacing ? 'replaceFailed' : 'saveFailed'),
            });
        }
      });
    }

    async function clear() {
      if (
        (!status?.configured && status?.configuration !== 'invalid') ||
        !status.writable ||
        runnerRef.current.active
      )
        return;
      await runnerRef.current.run('clear', async () => {
        if (mounted.current) {
          setNotice(null);
          setDraft('');
          setReveal(false);
        }
        try {
          const api = await requireApi();
          const next = await invokeMakerAuth(api, 'clearToken');
          if (!mounted.current) return;
          setStatus(next);
          setLoadError('');
          setConfirmingClear(false);
          setNotice({ kind: 'success', text: t('cleared') });
        } catch (error) {
          if (mounted.current)
            setNotice({ kind: 'error', text: authErrorFeedback(error, t, 'clearFailed') });
        }
      });
    }

    async function check() {
      if (!status?.configured || runnerRef.current.active) return;
      await runnerRef.current.run('check', async () => {
        if (mounted.current) {
          setNotice(null);
          setConfirmingClear(false);
        }
        try {
          const api = await requireApi();
          const next = await invokeMakerAuth(api, 'checkNow');
          if (!mounted.current) return;
          setStatus(next);
          setLoadError('');
          if (next.actualStatus === 'valid') {
            setNotice({ kind: 'success', text: t('checkValidNotice') });
          } else if (['expired', 'invalid', 'forbidden'].includes(next.actualStatus)) {
            setNotice({ kind: 'error', text: t('checkInvalidNotice') });
          } else {
            setNotice({ kind: 'error', text: t('checkErrorNotice') });
          }
        } catch (error) {
          if (mounted.current)
            setNotice({ kind: 'error', text: authErrorFeedback(error, t, 'checkRequestFailed') });
        }
      });
    }

    return h(PanelView, {
      t,
      status,
      draft,
      reveal,
      busy,
      notice,
      loadError,
      confirmingClear,
      inputId,
      onDraftChange: setDraft,
      onToggleReveal: () => setReveal((current) => !current),
      onSave: () => {
        void save();
      },
      onClearRequest: () => {
        setNotice(null);
        setConfirmingClear(true);
      },
      onClearConfirm: () => {
        void clear();
      },
      onClearCancel: () => setConfirmingClear(false),
      onCheck: () => {
        void check();
      },
      onRetry: () => {
        void reload();
      },
      onStartLogin: () => {
        void startLogin();
      },
      onCancelLogin: () => {
        void cancelLogin();
      },
    });
  };
}

export function createMakerClientPlugin(React) {
  const h = React.createElement;
  const Settings = createMakerTokenSettings(React);

  class MakerAuthRenderBoundary extends React.Component {
    constructor(props) {
      super(props);
      this.state = { failed: false };
    }

    static getDerivedStateFromError() {
      return { failed: true };
    }

    render() {
      if (this.state.failed) {
        return h(
          'p',
          { className: 'dsh-maker-auth-error-boundary', role: 'alert' },
          this.props.t('renderError')
        );
      }
      return this.props.children;
    }
  }

  return {
    inject: ['slots', 'locale'],
    apply(ctx) {
      // ClientRemote.$mount owns its registration effect on this same ctx.
      const acquireApi = createMakerAuthApiProvider(ctx);
      ctx.effect(
        () => ctx.locale.register(LOCALE_NAMESPACE, { zh, en }),
        'maker: auth dictionaries'
      );
      ctx.slots.inject('plugins.bundle.config', () =>
        ctx.slots.register(
          {
            name: 'plugins.bundle.config',
            key: PACKAGE_NAME,
            locale: LOCALE_NAMESPACE,
          },
          ({ t, view }) =>
            view === 'page'
              ? h(MakerAuthRenderBoundary, { t }, h(Settings, { t, acquireApi }))
              : null
        )
      );
    },
  };
}

export const definition = {
  id: PACKAGE_NAME,
  factory(require) {
    return createMakerClientPlugin(require('react'));
  },
};

export const STYLES = `
.dsh-maker-auth-root, .dsh-maker-auth-root * { box-sizing: border-box; }
.dsh-maker-auth-root { display: flex; flex-direction: column; gap: 14px; width: 100%; max-width: 760px; min-width: 0; color: var(--dsw-alias-label-primary); font-size: 13px; line-height: 20px; }
.dsh-maker-auth-header { display: flex; flex-direction: column; gap: 4px; }
.dsh-maker-auth-title { margin: 0; color: var(--dsw-alias-label-primary); font-size: 18px; line-height: 26px; font-weight: 600; }
.dsh-maker-auth-subtitle, .dsh-maker-auth-hint, .dsh-maker-auth-readonly, .dsh-maker-auth-loading { margin: 0; color: var(--dsw-alias-label-secondary); overflow-wrap: anywhere; }
.dsh-maker-auth-notice, .dsh-maker-auth-unavailable, .dsh-maker-auth-confirm { border: 1px solid var(--dsw-alias-border-l1); border-left-width: 3px; border-radius: 8px; padding: 10px 12px; background: var(--dsw-alias-bg-layer-1); overflow-wrap: anywhere; white-space: pre-line; }
.dsh-maker-auth-notice-success { border-left-color: var(--dsw-alias-state-success-primary); color: var(--dsw-alias-state-success-primary); }
.dsh-maker-auth-notice-error, .dsh-maker-auth-unavailable { border-left-color: var(--dsw-alias-state-error-primary); color: var(--dsw-alias-state-error-primary); }
.dsh-maker-auth-unavailable p, .dsh-maker-auth-confirm p { margin: 0 0 9px; }
.dsh-maker-auth-status-list { display: flex; flex-direction: column; margin: 0; border: 1px solid var(--dsw-alias-border-l1); border-radius: 10px; background: var(--dsw-alias-bg-layer-1); }
.dsh-maker-auth-status-row { display: grid; grid-template-columns: minmax(110px, 0.35fr) minmax(0, 1fr); gap: 12px; padding: 10px 13px; border-bottom: 1px solid var(--dsw-alias-border-l1); }
.dsh-maker-auth-status-row:last-child { border-bottom: 0; }
.dsh-maker-auth-status-row dt { color: var(--dsw-alias-label-secondary); }
.dsh-maker-auth-status-row dd { margin: 0; min-width: 0; overflow-wrap: anywhere; }
.dsh-maker-auth-tone-success { color: var(--dsw-alias-state-success-primary); }
.dsh-maker-auth-tone-error { color: var(--dsw-alias-state-error-primary); }
.dsh-maker-auth-tone-warn { color: var(--dsw-alias-state-warn-primary); }
.dsh-maker-auth-tone-muted, .dsh-maker-auth-tone-ongoing { color: var(--dsw-alias-label-primary); }
.dsh-maker-auth-readonly { color: var(--dsw-alias-state-warn-primary); }
.dsh-maker-auth-form { display: flex; flex-direction: column; gap: 13px; border: 1px solid var(--dsw-alias-border-l1); border-radius: 10px; padding: 15px; background: var(--dsw-alias-bg-layer-1); }
.dsh-maker-auth-field { display: flex; flex-direction: column; gap: 6px; min-width: 0; }
.dsh-maker-auth-label { color: var(--dsw-alias-label-primary); font-weight: 500; }
.dsh-maker-auth-input-row { display: flex; flex-wrap: wrap; align-items: stretch; gap: 8px; }
.dsh-maker-auth-input { flex: 1 1 240px; display: block; width: 100%; min-width: 0; min-height: 36px; border: 1px solid var(--dsw-alias-border-l2); border-radius: 7px; padding: 7px 9px; background: var(--dsw-alias-bg-base); color: var(--dsw-alias-label-primary); font: inherit; }
.dsh-maker-auth-input::placeholder { color: var(--dsw-alias-label-secondary); }
.dsh-maker-auth-actions { display: flex; flex-wrap: wrap; align-items: center; gap: 8px; min-width: 0; }
.dsh-maker-auth-button { min-height: 34px; max-width: 100%; border: 1px solid var(--dsw-alias-border-l2); border-radius: 7px; padding: 6px 12px; background: var(--dsw-alias-bg-layer-2); color: var(--dsw-alias-label-primary); font: inherit; cursor: pointer; overflow-wrap: anywhere; }
.dsh-maker-auth-primary { border-color: var(--dsw-alias-brand-primary); background: var(--dsw-alias-brand-primary); color: var(--dsw-alias-bg-base); }
.dsh-maker-auth-danger { border-color: var(--dsw-alias-state-error-primary); color: var(--dsw-alias-state-error-primary); }
.dsh-maker-auth-button:focus-visible, .dsh-maker-auth-input:focus-visible { outline: 2px solid var(--dsw-alias-brand-primary); outline-offset: 2px; }
.dsh-maker-auth-button:disabled, .dsh-maker-auth-input:disabled { opacity: 0.55; cursor: not-allowed; }
.dsh-maker-auth-authorize-link { display: inline-flex; align-items: center; min-height: 34px; color: var(--dsw-alias-brand-primary); text-decoration: underline; overflow-wrap: anywhere; }
.dsh-maker-auth-error-boundary { color: var(--dsw-alias-state-error-primary); }
@media (max-width: 520px) {
  .dsh-maker-auth-status-row { grid-template-columns: minmax(0, 1fr); gap: 2px; }
  .dsh-maker-auth-form { padding: 13px; }
  .dsh-maker-auth-input-row, .dsh-maker-auth-actions { width: 100%; }
  .dsh-maker-auth-button { white-space: normal; }
}
`;
