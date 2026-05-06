const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs-extra');
const os = require('node:os');
const path = require('node:path');

const { getClaudeSettingsPath } = require('../src/utils/os');
const { buildClaudeSettings, writeGlobalClaudeSettings } = require('../src/settings');

test('getClaudeSettingsPath resolves platform-specific Claude Code settings paths', () => {
  assert.equal(
    getClaudeSettingsPath({ platform: 'win32', homeDir: 'C:\\Users\\Ada' }),
    'C:\\Users\\Ada\\.claude\\settings.json'
  );

  assert.equal(
    getClaudeSettingsPath({ platform: 'darwin', homeDir: '/Users/ada' }),
    path.join('/Users/ada', '.claude', 'settings.json')
  );

  assert.equal(
    getClaudeSettingsPath({ platform: 'linux', homeDir: '/home/ada' }),
    path.join('/home/ada', '.claude', 'settings.json')
  );
});

test('buildClaudeSettings always includes required plugins and selected optional plugins', () => {
  const settings = buildClaudeSettings(['gitnexus', 'security-audit']);

  assert.equal(settings.plugins.superpowers.enabled, true);
  assert.equal(settings.plugins['web-development/react-best-practices'].enabled, true);
  assert.equal(settings.plugins.gitnexus.enabled, true);
  assert.equal(settings.plugins['security-audit'].enabled, true);
  assert.ok(settings.permissions.allow.includes('Bash(npm run test*)'));
});

test('writeGlobalClaudeSettings merges with existing settings instead of replacing them', async () => {
  const tmp = await fs.mkdtemp(path.join(os.tmpdir(), 'create-ai-app-settings-'));
  const settingsPath = path.join(tmp, '.claude', 'settings.json');
  await fs.outputJson(settingsPath, {
    theme: 'dark',
    plugins: {
      existing: { enabled: true }
    },
    permissions: {
      allow: ['Read'],
      deny: ['Bash(rm*)']
    }
  });

  await writeGlobalClaudeSettings(['gitnexus'], {
    settingsPath,
    logger: { warn() {} }
  });

  const settings = await fs.readJson(settingsPath);
  assert.equal(settings.theme, 'dark');
  assert.equal(settings.plugins.existing.enabled, true);
  assert.equal(settings.plugins.gitnexus.enabled, true);
  assert.ok(settings.permissions.allow.includes('Read'));
  assert.ok(settings.permissions.allow.includes('Bash(npm run test*)'));
  assert.ok(settings.permissions.deny.includes('Bash(rm*)'));
});
