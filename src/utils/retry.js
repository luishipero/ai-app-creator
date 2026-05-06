async function retry(operation, options = {}) {
  const attempts = options.attempts || 3;
  const intervalMs = options.intervalMs || 200;
  let lastError;

  for (let attempt = 1; attempt <= attempts; attempt += 1) {
    try {
      return await operation(attempt);
    } catch (error) {
      lastError = error;
      if (attempt < attempts) {
        await wait(intervalMs);
      }
    }
  }

  throw lastError;
}

function wait(ms) {
  return new Promise((resolve) => {
    setTimeout(resolve, ms);
  });
}

module.exports = {
  retry
};
