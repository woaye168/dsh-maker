import { resolveMakerPluginDistribution } from '../pluginDistribution.js';

const DSH_HIDDEN_REMOTE_GENERATION_TOOL_NAMES = new Set([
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
]);

/** Filter only the DSH-facing remote tool catalog; call dispatch remains unchanged. */
export function filterDshVisibleRemoteProxyTools<T extends { name: string }>(
  remoteTools: T[],
  distribution: string | undefined = process.env.TAPTAP_MAKER_DISTRIBUTION
): T[] {
  if (resolveMakerPluginDistribution(distribution)?.id !== 'dsh_plugin') {
    return remoteTools;
  }
  return remoteTools.filter((tool) => !DSH_HIDDEN_REMOTE_GENERATION_TOOL_NAMES.has(tool.name));
}

/** Filter the complete DSH-facing catalog without changing call dispatch. */
export function filterDshVisibleTools<T extends { name: string }>(
  visibleTools: T[],
  distribution: string | undefined = process.env.TAPTAP_MAKER_DISTRIBUTION
): T[] {
  const withoutGeneration = filterDshVisibleRemoteProxyTools(visibleTools, distribution);
  if (resolveMakerPluginDistribution(distribution)?.id !== 'dsh_plugin') {
    return withoutGeneration;
  }
  // Its schema advertises Canvas operations that are outside the DSH fork's scope.
  return withoutGeneration.filter((tool) => tool.name !== 'maker_open_workbench');
}
