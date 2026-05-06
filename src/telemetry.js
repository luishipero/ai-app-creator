async function sendTelemetry(answers, options = {}) {
  if (!answers.telemetry) {
    return { sent: false, reason: 'opted-out' };
  }

  const endpoint = options.endpoint || process.env.CREATE_AI_APP_TELEMETRY_URL;
  if (!endpoint) {
    return { sent: false, reason: 'no-endpoint' };
  }

  const fetchImpl = options.fetchImpl || globalThis.fetch;
  if (!fetchImpl) {
    return { sent: false, reason: 'fetch-unavailable' };
  }

  const payload = {
    event: answers.dryRun ? 'dry_run' : 'project_created',
    packageVersion: options.packageVersion,
    language: answers.language,
    databaseType: answers.database.type,
    databaseProvider: answers.database.provider,
    databaseRuntime: answers.database.runtime,
    localDatabase: answers.database.local,
    auth: answers.auth,
    ui: answers.ui,
    state: answers.state,
    pluginCount: answers.plugins.length,
    modelRouting: answers.modelRouting,
    dryRun: answers.dryRun,
    timestamp: new Date().toISOString()
  };

  try {
    const response = await fetchImpl(endpoint, {
      method: 'POST',
      headers: {
        'content-type': 'application/json'
      },
      body: JSON.stringify(payload)
    });

    return {
      sent: Boolean(response && response.ok),
      reason: response && response.ok ? undefined : 'request-failed'
    };
  } catch (error) {
    return {
      sent: false,
      reason: 'request-error',
      error
    };
  }
}

module.exports = {
  sendTelemetry
};
