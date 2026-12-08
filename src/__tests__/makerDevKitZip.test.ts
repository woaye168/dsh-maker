import { spawnSync } from 'node:child_process';

import { extractZip } from '../maker/cli/devKit';

jest.mock('node:child_process', () => ({ spawnSync: jest.fn() }));

const mockedSpawn = jest.mocked(spawnSync);
const platform = Object.getOwnPropertyDescriptor(process, 'platform')!;

function result(status: number, stderr = '') {
  return { status, stdout: '', stderr } as ReturnType<typeof spawnSync>;
}

afterEach(() => {
  mockedSpawn.mockReset();
  Object.defineProperty(process, 'platform', platform);
});

test('extractZip falls back to safe Python extraction when PowerShell is unavailable', () => {
  Object.defineProperty(process, 'platform', { ...platform, value: 'win32' });
  mockedSpawn
    .mockReturnValueOnce(result(1, 'running scripts is disabled'))
    .mockReturnValueOnce(result(1, 'unzip is not installed'))
    .mockReturnValueOnce(result(0));

  extractZip('C:\\tmp\\dev-kit.zip', 'D:\\work\\project');

  expect(mockedSpawn).toHaveBeenCalledTimes(3);
  expect(mockedSpawn.mock.calls[2]?.[0]).toBe('python3');
  const args = mockedSpawn.mock.calls[2]?.[1] as string[];
  expect(args[0]).toBe('-c');
  expect(args[1]).toContain('zipfile.ZipFile');
  expect(args[1]).toContain('Blocked unsafe zip entry');
  expect(args.slice(-2)).toEqual(['C:\\tmp\\dev-kit.zip', 'D:\\work\\project']);
});

test('extractZip preserves the PowerShell failure when every fallback fails', () => {
  Object.defineProperty(process, 'platform', { ...platform, value: 'win32' });
  mockedSpawn.mockImplementation(() => result(1, 'extract failed'));

  expect(() => extractZip('archive.zip', 'target')).toThrow(/powershell: extract failed/);
  expect(mockedSpawn).toHaveBeenCalledTimes(4);
});
