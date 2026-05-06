const test = require('node:test');
const assert = require('node:assert/strict');

const packageJson = require('../package.json');

test('root package exposes npm run build to package the scaffolder', () => {
  assert.equal(packageJson.scripts.build, 'npm pack');
});
