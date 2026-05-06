const test = require('node:test');
const assert = require('node:assert/strict');

const {
  normalizeAnswers,
  parseArgs,
  validateProjectName
} = require('../src/cli');

test('validateProjectName accepts npm-safe lowercase names and rejects spaces or uppercase', () => {
  assert.equal(validateProjectName('my-ai-app'), undefined);
  assert.match(validateProjectName('MyApp'), /lowercase/);
  assert.match(validateProjectName('my app'), /spaces/);
  assert.match(validateProjectName('@scope/app'), /npm-safe/);
});

test('parseArgs supports non-interactive CLI flags from the spec', () => {
  const parsed = parseArgs([
    'test-app',
    '--ts',
    '--db',
    'postgres',
    '--auth',
    'clerk',
    '--ui',
    'shadcn',
    '--state',
    'zustand',
    '--plugins',
    'gitnexus,frontend-design',
    '--no-model-routing',
    '--no-telemetry',
    '--dry-run'
  ]);

  assert.equal(parsed.projectName, 'test-app');
  assert.equal(parsed.language, 'typescript');
  assert.equal(parsed.database.provider, 'postgresql-supabase');
  assert.equal(parsed.auth, 'clerk');
  assert.equal(parsed.ui, 'shadcn');
  assert.equal(parsed.state, 'zustand');
  assert.deepEqual(parsed.plugins, ['gitnexus', 'frontend-design']);
  assert.equal(parsed.modelRouting, false);
  assert.equal(parsed.telemetry, false);
  assert.equal(parsed.dryRun, true);
  assert.equal(parsed.interactive, false);
});

test('normalizeAnswers prioritizes provider-native auth options', () => {
  assert.equal(
    normalizeAnswers({
      projectName: 'firebase-app',
      language: 'typescript',
      dbType: 'nosql',
      dbProvider: 'firebase-firestore',
      dbRuntime: 'cloud',
      localDb: 'none',
      auth: 'auto',
      ui: 'none',
      state: 'none',
      plugins: [],
      modelRouting: true,
      telemetry: false
    }).auth,
    'firebase'
  );

  assert.equal(
    normalizeAnswers({
      projectName: 'supabase-app',
      language: 'typescript',
      dbType: 'sql',
      dbProvider: 'postgresql-supabase',
      dbRuntime: 'cloud',
      localDb: 'none',
      auth: 'auto',
      ui: 'none',
      state: 'none',
      plugins: [],
      modelRouting: true,
      telemetry: false
    }).auth,
    'supabase'
  );
});
