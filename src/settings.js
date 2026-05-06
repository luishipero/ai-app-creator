const fs = require('fs-extra');
const path = require('node:path');

const { getClaudeSettingsPath } = require('./utils/os');
const { retry } = require('./utils/retry');

const CORE_PLUGINS = [
  'superpowers',
  'web-development/react-best-practices'
];

function buildClaudeSettings(selectedPlugins = []) {
  const plugins = {};
  for (const plugin of [...CORE_PLUGINS, ...selectedPlugins]) {
    plugins[plugin] = { enabled: true };
  }

  return {
    plugins,
    permissions: {
      allow: [
        'Read',
        'Write',
        'Edit',
        'Bash(npm install*)',
        'Bash(npm run dev*)',
        'Bash(npm run build*)',
        'Bash(npm run test*)',
        'Bash(npx gitnexus*)'
      ],
      deny: []
    }
  };
}

async function writeGlobalClaudeSettings(selectedPlugins = [], options = {}) {
  const settingsPath = options.settingsPath || getClaudeSettingsPath(options);
  const logger = options.logger || console;
  const fsImpl = options.fsImpl || fs;
  const settings = buildClaudeSettings(selectedPlugins);

  logger.warn(`Claude Code settings will be written to ${settingsPath}. This will configure your selected plugins and permissions.`);

  try {
    await retry(async () => {
      const existing = await readExistingSettings(fsImpl, settingsPath);
      const merged = mergeClaudeSettings(existing, settings);
      await fsImpl.ensureDir(path.dirname(settingsPath));
      await fsImpl.writeJson(settingsPath, merged, { spaces: 2 });
    }, {
      attempts: 3,
      intervalMs: 200
    });

    return {
      path: settingsPath,
      written: true
    };
  } catch (error) {
    logger.warn(`Unable to write Claude Code settings after 3 attempts. Manually specify the correct .claude folder path and copy the generated settings.json there.`);
    return {
      path: settingsPath,
      written: false,
      error
    };
  }
}

async function readExistingSettings(fsImpl, settingsPath) {
  try {
    if (!await fsImpl.pathExists(settingsPath)) {
      return {};
    }

    return await fsImpl.readJson(settingsPath);
  } catch (_error) {
    return {};
  }
}

function mergeClaudeSettings(existing, generated) {
  return {
    ...existing,
    plugins: {
      ...(existing.plugins || {}),
      ...generated.plugins
    },
    permissions: {
      ...(existing.permissions || {}),
      allow: unique([
        ...((existing.permissions && existing.permissions.allow) || []),
        ...generated.permissions.allow
      ]),
      deny: unique([
        ...((existing.permissions && existing.permissions.deny) || []),
        ...generated.permissions.deny
      ])
    }
  };
}

function unique(values) {
  return [...new Set(values)];
}

module.exports = {
  buildClaudeSettings,
  mergeClaudeSettings,
  writeGlobalClaudeSettings
};
