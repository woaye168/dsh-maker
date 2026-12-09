import {
  attachMakerBuildSuccessSideEffectsForTest,
  formatRuntimeLogWatchCommand,
} from '../maker/server/mcp';

test('runtime log watcher formats the same managed Node that it executes', () => {
  const original = process.env.TAPTAP_MAKER_NODE_BIN;
  process.env.TAPTAP_MAKER_NODE_BIN = process.execPath;
  try {
    const command = formatRuntimeLogWatchCommand({
      projectRoot: 'D:\\Maker\\project',
      env: 'production',
      serverUrl: 'https://maker.example/mcp/v1',
    } as Parameters<typeof formatRuntimeLogWatchCommand>[0]);
    expect(command.command).toBe(process.execPath);
    expect(command.text).toContain(process.execPath);
    expect(command.args).toContain('watch');
  } finally {
    if (original === undefined) delete process.env.TAPTAP_MAKER_NODE_BIN;
    else process.env.TAPTAP_MAKER_NODE_BIN = original;
  }
});

test('runtime log watcher failure preserves a successful remote build result', async () => {
  const result = await attachMakerBuildSuccessSideEffectsForTest(
    {
      mode: 'remote_build',
      projectRoot: 'D:\\Maker\\project',
      projectId: 'app-1',
      projectPath: 'app-1/workspace',
      serverUrl: 'https://maker.example/mcp/v1',
      env: 'production',
      timeoutMs: 1000,
      buildArgs: {},
      resultText: 'build ok',
    } as Parameters<typeof attachMakerBuildSuccessSideEffectsForTest>[0],
    {
      startRuntimeLogWatch: async () => {
        throw new Error('watcher unavailable');
      },
    }
  );
  expect(result.mode).toBe('remote_build');
  expect(result.runtimeLogWatch?.started).toBe(false);
  expect(result.runtimeLogWatch?.error).toContain('watcher unavailable');
});
