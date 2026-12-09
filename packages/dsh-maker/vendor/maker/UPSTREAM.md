# Vendored Maker runtime

- Upstream package: `@taptap/maker@0.0.42`
- Local artifact version: `0.0.42-dsh.1`
- Upstream source base: `taptap/instant-games-open-mcp` commit `f5defacb8a8f4c8df516f1a6e4b29c823a995115`
- Fork changes: Windows PowerShell extraction falls back to the existing zip-slip-safe Python extractor; initialization reports incomplete dev-kit preparation explicitly; detached console, preview, embedded proxy and runtime-log processes preserve `ELECTRON_RUN_AS_NODE` and can use an existing ordinary Node via `TAPTAP_MAKER_NODE_BIN`; runtime-log watcher failures preserve a successful remote build result.

`runtime/maker.js` is the self-contained CLI/MCP bundle. `runtime/storage.js` exports only the upstream
`loadPat`/`savePat`/`clearPat` implementation for the DSH authentication panel; it does not start MCP.
`docs/` and `skills/` retain the corresponding upstream package resources, but are not automatically
mounted as DSH Agent Skills. The original `bin/taptap-maker` points to `runtime/maker.js`.
Do not overwrite this directory with a plain `npm install @taptap/maker`; that would discard fork changes.

For maintainers, after changing `src/maker/cli/devKit.ts`, `src/maker/cli/commands.ts`, `src/maker/system/managedNode.ts`, `src/maker/system/backgroundProcess.ts` or `src/maker/server/mcp.ts`, run the targeted Jest tests and build from the repository root:

```powershell
npx jest src/__tests__/makerDevKitZip.test.ts src/__tests__/makerManagedNode.test.ts src/__tests__/makerBackgroundProcess.test.ts src/__tests__/makerRuntimeLogWatch.test.ts --runInBand
$env:MAKER_PACKAGE_VERSION = '0.0.42-dsh.1'
node scripts/bundle-maker.js
Copy-Item dist/maker.js packages/dsh-maker/vendor/maker/runtime/maker.js
node scripts/bundle-maker-storage.js
Set-Location packages/dsh-maker
npm test
```

Review the actual version header and test the vendored CLI before committing the generated runtime.
