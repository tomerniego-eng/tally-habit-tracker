const { mkdtempSync, rmSync } = require('node:fs');
const { tmpdir } = require('node:os');
const { join } = require('node:path');
const { spawnSync } = require('node:child_process');
const output = mkdtempSync(join(tmpdir(), 'tally-tests-'));
try {
  const compile = spawnSync('pnpm', ['exec', 'tsc', '--ignoreConfig', '--target', 'ES2022',
    '--module', 'commonjs', '--moduleResolution', 'node', '--ignoreDeprecations', '6.0',
    '--skipLibCheck', '--esModuleInterop', '--resolveJsonModule', '--rootDir', '.', '--outDir', output,
    'lib/types.ts', 'lib/calculations.ts', 'lib/templates.ts', 'lib/sampleData.ts', 'lib/mutations.ts', 'lib/storage.ts', 'lib/storage.web.ts',
    'lib/phase2.ts', 'lib/quit.ts', 'lib/quitPresentation.ts', 'lib/confetti.ts', 'lib/quitMutations.ts', 'lib/quitContent.ts', 'lib/quitNotifications.ts', 'lib/noticePlan.ts',
    'lib/notifications.ts', 'lib/notifications.web.ts', 'lib/report.ts', 'lib/journal.ts', 'lib/vacation.ts', 'lib/backup.ts', 'lib/formatting.ts', 'lib/writingPrompts.ts', 'lib/social.ts'], { stdio: 'inherit' });
  if (compile.status !== 0) process.exitCode = compile.status ?? 1;
  else {
    const tests = spawnSync(process.execPath, ['--test', 'tests/calculations.test.cjs', 'tests/storage.test.cjs', 'tests/phase2.test.cjs', 'tests/notifications.test.cjs', 'tests/quit.test.cjs', 'tests/quitPresentation.test.cjs', 'tests/quitCheckIns.test.cjs', 'tests/phase4.test.cjs', 'tests/phase5.test.cjs', 'tests/writingPrompts.test.cjs', 'tests/social.test.cjs'], {
      stdio: 'inherit', env: { ...process.env, TZ: 'Australia/Sydney', TALLY_TEST_BUILD: join(output, 'lib'), NODE_PATH: join(process.cwd(), 'node_modules') },
    });
    process.exitCode = tests.status ?? 1;
  }
} finally { rmSync(output, { recursive: true, force: true }); }
