#!/usr/bin/env node

const { runCli } = require('../src/cli');

runCli(process.argv.slice(2)).catch((error) => {
  if (error && error.message) {
    console.error(error.message);
  } else {
    console.error(error);
  }
  process.exit(1);
});
