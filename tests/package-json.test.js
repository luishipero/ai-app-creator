const test = require('node:test');
const assert = require('node:assert/strict');

const { buildPackageJson } = require('../src/utils/packageJson');

test('buildPackageJson includes selected stack dependencies and module test scripts', () => {
  const pkg = buildPackageJson({
    projectName: 'demo-ai-app',
    language: 'typescript',
    database: {
      type: 'sql',
      provider: 'postgresql-supabase',
      runtime: 'mix',
      local: 'sqlite'
    },
    auth: 'clerk',
    ui: 'shadcn',
    state: 'zustand'
  });

  assert.equal(pkg.name, 'demo-ai-app');
  assert.equal(pkg.scripts.dev, 'next dev');
  assert.equal(pkg.scripts['test:components'], 'vitest run tests/components');
  assert.equal(pkg.scripts['test:hooks'], 'vitest run tests/hooks');
  assert.equal(pkg.dependencies.next, 'latest');
  assert.equal(pkg.dependencies['@supabase/supabase-js'], 'latest');
  assert.equal(pkg.dependencies['@clerk/nextjs'], 'latest');
  assert.equal(pkg.dependencies.zustand, 'latest');
  assert.equal(pkg.devDependencies['@tailwindcss/postcss'], 'latest');
  assert.equal(pkg.devDependencies.typescript, 'latest');
  assert.equal(pkg.overrides.postcss, 'latest');
});

test('buildPackageJson omits TypeScript-only dependencies for JavaScript apps', () => {
  const pkg = buildPackageJson({
    projectName: 'plain-ai-app',
    language: 'javascript',
    database: {
      type: 'none',
      provider: 'none',
      runtime: 'none',
      local: 'none'
    },
    auth: 'none',
    ui: 'none',
    state: 'none'
  });

  assert.equal(pkg.name, 'plain-ai-app');
  assert.equal(pkg.devDependencies.typescript, undefined);
  assert.equal(pkg.dependencies.next, 'latest');
});
