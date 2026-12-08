import { resolveMakerPluginDistribution } from './pluginDistribution.js';

/**
 * The DSH fork deliberately advertises only its code-first local workflow.
 * This affects the DSH plugin's initialization and managed project policy only;
 * standalone Maker distributions retain their complete upstream capabilities.
 */
export function makerCapabilityRoutingForDistribution(
  distribution = process.env.TAPTAP_MAKER_DISTRIBUTION
): string {
  if (resolveMakerPluginDistribution(distribution)?.client !== 'dsh') return '';
  return [
    'TapTap Maker routing index:',
    '- Start/resume/status: maker://status; fallback maker_status_lite.',
    '- Build/remote Web preview/submit/push: check status, use maker_build_current_directory.',
    '- Local preview: taptap-maker preview --target-dir; no commit/remote build.',
    '  Requested preview iteration only: status, refresh live game edits. Never revive stopped sessions.',
    '- run-lua-validate: preview validate via taptap-maker-local; network/server projects use --network.',
    '- Ads: read maker://ads-integration-guide before any ad-related work.',
    '- Tap flows: test QR -> generate_test_qrcode.',
    '- Player feedback or real-device/server logs -> get_debug_feedbacks only when exposed.',
    '- Project-local resources: create or generate files under assets/, then use generate_resource_meta when required.',
    '- Resource .meta/UUID: generate_resource_meta; never invent UUIDs.',
    '- Use the current project AGENTS.md and engine-docs/ as implementation sources of truth.',
    '- MCP/proxy infrastructure failure: diagnose, ask once for consent, then use the active client command with mcp report.',
    '',
    'Read matched references only. Follow schema and next_action.',
  ].join('\n');
}
