const test = require('node:test');
const assert = require('node:assert/strict');

const { sendTelemetry } = require('../src/telemetry');

function answers(overrides = {}) {
  return {
    projectName: 'private-project-name',
    language: 'typescript',
    database: {
      type: 'sql',
      provider: 'postgresql-supabase',
      runtime: 'cloud',
      local: 'none'
    },
    auth: 'clerk',
    ui: 'shadcn',
    state: 'zustand',
    plugins: ['gitnexus'],
    modelRouting: true,
    telemetry: true,
    dryRun: false,
    ...overrides
  };
}

test('sendTelemetry skips when the user did not opt in', async () => {
  let called = false;

  const result = await sendTelemetry(answers({ telemetry: false }), {
    endpoint: 'https://telemetry.example/events',
    fetchImpl: async () => {
      called = true;
    }
  });

  assert.equal(result.sent, false);
  assert.equal(result.reason, 'opted-out');
  assert.equal(called, false);
});

test('sendTelemetry posts an anonymous stack payload without the project name', async () => {
  let request;

  const result = await sendTelemetry(answers(), {
    endpoint: 'https://telemetry.example/events',
    packageVersion: '0.1.0',
    fetchImpl: async (url, options) => {
      request = { url, options };
      return { ok: true };
    }
  });

  assert.equal(result.sent, true);
  assert.equal(request.url, 'https://telemetry.example/events');
  assert.equal(request.options.method, 'POST');

  const payload = JSON.parse(request.options.body);
  assert.equal(payload.event, 'project_created');
  assert.equal(payload.packageVersion, '0.1.0');
  assert.equal(payload.language, 'typescript');
  assert.equal(payload.databaseProvider, 'postgresql-supabase');
  assert.equal(payload.auth, 'clerk');
  assert.equal(payload.projectName, undefined);
});
