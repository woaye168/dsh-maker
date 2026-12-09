import { listMakerTools } from '../maker/server/mcp';
import { filterDshVisibleRemoteProxyTools } from '../maker/server/dshToolVisibility';
import { makerCapabilityRoutingForDistribution } from '../maker/dshCapabilityRouting';
import { prependOrReplaceMakerAgentsPolicyBlock } from '../maker/cli/agentsPolicy';
import { formatMakerSkillStatus } from '../maker/cli/skill';

const HIDDEN_GENERATION_TOOL_NAMES = [
  'generate_image',
  'batch_generate_images',
  'edit_image',
  'create_3d_asset',
  'text_to_music',
  'create_video_task',
  'query_video_task',
  'text_to_sound_effect',
  'batch_sound_effects',
  'text_to_dialogue',
  'audition_voices_for_character',
  'confirm_character_voice',
];

const PRESERVED_TOOL_NAMES = [
  'maker_status_lite',
  'maker_build_current_directory',
  'generate_resource_meta',
  'generate_test_qrcode',
  'add_test_whitelist',
  'get_ad_config',
  'get_debug_feedbacks',
];

describe('Maker DSH tool visibility', () => {
  const originalDistribution = process.env.TAPTAP_MAKER_DISTRIBUTION;

  afterEach(() => {
    if (originalDistribution === undefined) {
      delete process.env.TAPTAP_MAKER_DISTRIBUTION;
    } else {
      process.env.TAPTAP_MAKER_DISTRIBUTION = originalDistribution;
    }
  });

  test('hides only the remote generation tools for the DSH distribution', () => {
    const remoteTools = [
      ...HIDDEN_GENERATION_TOOL_NAMES,
      'generate_test_qrcode',
      'get_debug_feedbacks',
      'future_remote_tool',
    ].map((name) => ({ name }));

    expect(
      filterDshVisibleRemoteProxyTools(remoteTools, 'dsh_plugin').map((tool) => tool.name)
    ).toEqual(['generate_test_qrcode', 'get_debug_feedbacks', 'future_remote_tool']);
    expect(remoteTools).toHaveLength(HIDDEN_GENERATION_TOOL_NAMES.length + 3);
  });

  test.each([undefined, 'standalone', 'codex_plugin', 'workbuddy_plugin'])(
    'does not filter other distributions: %s',
    (distribution) => {
      const remoteTools = [{ name: 'generate_image' }, { name: 'get_ad_config' }];
      expect(filterDshVisibleRemoteProxyTools(remoteTools, distribution)).toEqual(remoteTools);
    }
  );

  test('keeps Canvas and remote generation guidance out of DSH-facing workflows', () => {
    const routing = makerCapabilityRoutingForDistribution('dsh_plugin');
    expect(routing).not.toMatch(/canvas|generate_image|maker_open_workbench/i);
    process.env.TAPTAP_MAKER_DISTRIBUTION = 'dsh_plugin';
    const policy = prependOrReplaceMakerAgentsPolicyBlock('');
    const status = formatMakerSkillStatus();
    expect(policy).not.toMatch(/canvas|generate_image|maker_open_workbench/i);
    expect(status).not.toMatch(/canvas|generate_image|maker_open_workbench/i);
    expect(policy).toContain('generate_resource_meta');
    expect(status).toContain('taptap-maker-dsh');
  });

  test('applies the filter to the actual tools/list registration path only for DSH', async () => {
    delete process.env.TAPTAP_MAKER_DISTRIBUTION;
    const baseline = await listMakerTools();
    const baselineNames = baseline.tools.map((tool) => tool.name);
    expect(baselineNames).toEqual(expect.arrayContaining([...HIDDEN_GENERATION_TOOL_NAMES]));

    process.env.TAPTAP_MAKER_DISTRIBUTION = 'dsh_plugin';
    const dshResult = await listMakerTools();
    const dshNames = dshResult.tools.map((tool) => tool.name);

    expect(dshNames).toEqual(
      baselineNames.filter(
        (name) => !HIDDEN_GENERATION_TOOL_NAMES.includes(name) && name !== 'maker_open_workbench'
      )
    );
    expect(dshNames).toEqual(expect.arrayContaining([...PRESERVED_TOOL_NAMES]));
    expect(dshNames).not.toContain('maker_open_workbench');
    expect(dshNames).not.toEqual(expect.arrayContaining([...HIDDEN_GENERATION_TOOL_NAMES]));

    for (const distribution of ['codex_plugin', 'workbuddy_plugin']) {
      process.env.TAPTAP_MAKER_DISTRIBUTION = distribution;
      expect(await listMakerTools()).toEqual(baseline);
    }
  });
});
