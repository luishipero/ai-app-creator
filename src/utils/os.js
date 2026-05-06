const os = require('node:os');
const path = require('node:path');

function detectOS(platform = process.platform) {
  if (platform === 'win32') {
    return 'windows';
  }

  if (platform === 'darwin') {
    return 'macos';
  }

  return 'linux';
}

function getClaudeSettingsPath(options = {}) {
  const platform = options.platform || process.platform;
  const homeDir = options.homeDir || os.homedir();

  if (platform === 'win32') {
    return path.win32.join(homeDir, '.claude', 'settings.json');
  }

  return path.join(homeDir, '.claude', 'settings.json');
}

module.exports = {
  detectOS,
  getClaudeSettingsPath
};
