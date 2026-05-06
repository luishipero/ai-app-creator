const path = require('node:path');

const { generateProject } = require('./generator');
const { sendTelemetry } = require('./telemetry');

const DB_PROVIDER_BY_FLAG = {
  none: { type: 'none', provider: 'none' },
  postgres: { type: 'sql', provider: 'postgresql-supabase' },
  postgresql: { type: 'sql', provider: 'postgresql-supabase' },
  supabase: { type: 'sql', provider: 'postgresql-supabase' },
  planetscale: { type: 'sql', provider: 'postgresql-planetscale' },
  'docker-postgres': { type: 'sql', provider: 'postgresql-docker' },
  mysql: { type: 'sql', provider: 'mysql' },
  mongodb: { type: 'nosql', provider: 'mongodb' },
  mongo: { type: 'nosql', provider: 'mongodb' },
  firestore: { type: 'nosql', provider: 'firebase-firestore' },
  firebase: { type: 'nosql', provider: 'firebase-firestore' },
  neo4j: { type: 'graph', provider: 'neo4j' }
};

const CORE_PLUGINS = [
  'superpowers',
  'web-development/react-best-practices'
];

const OPTIONAL_PLUGINS = [
  'claude-api',
  'gitnexus',
  'frontend-design',
  'security-audit',
  'notion',
  'context7',
  'scheduled-tasks',
  'ultrareview'
];

function validateProjectName(value) {
  if (!value || !value.trim()) {
    return 'Project name is required.';
  }

  if (/\s/.test(value)) {
    return 'Project name cannot contain spaces.';
  }

  if (/[A-Z]/.test(value)) {
    return 'Project name must be lowercase.';
  }

  if (!/^[a-z0-9][a-z0-9._-]*$/.test(value)) {
    return 'Project name must be npm-safe: lowercase letters, numbers, dots, dashes, or underscores.';
  }

  if (value.startsWith('.') || value.startsWith('_')) {
    return 'Project name must start with a lowercase letter or number.';
  }

  return undefined;
}

function parseArgs(argv) {
  const parsed = {
    interactive: true,
    dryRun: false,
    runInstall: true,
    runGitInit: true
  };

  const args = [...argv];
  const positional = [];

  while (args.length > 0) {
    const arg = args.shift();

    if (arg === '--help' || arg === '-h') {
      parsed.help = true;
      parsed.interactive = false;
      continue;
    }

    if (arg === '--version' || arg === '-v') {
      parsed.version = true;
      parsed.interactive = false;
      continue;
    }

    if (arg === '--dry-run') {
      parsed.dryRun = true;
      continue;
    }

    if (arg === '--no-update-notifier') {
      parsed.noUpdateNotifier = true;
      continue;
    }

    if (arg === '--skip-install') {
      parsed.runInstall = false;
      continue;
    }

    if (arg === '--skip-git') {
      parsed.runGitInit = false;
      continue;
    }

    if (arg === '--ts') {
      parsed.language = 'typescript';
      parsed.interactive = false;
      continue;
    }

    if (arg === '--js') {
      parsed.language = 'javascript';
      parsed.interactive = false;
      continue;
    }

    if (arg === '--model-routing') {
      parsed.modelRouting = true;
      continue;
    }

    if (arg === '--no-model-routing') {
      parsed.modelRouting = false;
      continue;
    }

    if (arg === '--telemetry') {
      parsed.telemetry = true;
      continue;
    }

    if (arg === '--no-telemetry') {
      parsed.telemetry = false;
      continue;
    }

    if (arg.startsWith('--')) {
      const key = arg.slice(2);
      const value = args.shift();
      if (!value || value.startsWith('--')) {
        throw new Error(`Missing value for ${arg}.`);
      }

      parsed.interactive = false;
      applyFlag(parsed, key, value);
      continue;
    }

    positional.push(arg);
  }

  if (positional[0]) {
    parsed.projectName = positional[0];
    parsed.interactive = false;
  }

  if (!parsed.interactive && !parsed.help && !parsed.version) {
    return normalizeAnswers({
      projectName: parsed.projectName,
      language: parsed.language || 'typescript',
      dbType: parsed.dbType || 'sql',
      dbProvider: parsed.dbProvider || 'postgresql-supabase',
      dbRuntime: parsed.dbRuntime || 'cloud',
      localDb: parsed.localDb || 'none',
      auth: parsed.auth || 'none',
      ui: parsed.ui || 'none',
      state: parsed.state || 'none',
      plugins: parsed.plugins || [],
      modelRouting: parsed.modelRouting !== undefined ? parsed.modelRouting : true,
      telemetry: parsed.telemetry !== undefined ? parsed.telemetry : false,
      dryRun: parsed.dryRun,
      runInstall: parsed.runInstall,
      runGitInit: parsed.runGitInit,
      interactive: false
    });
  }

  return parsed;
}

function applyFlag(parsed, key, value) {
  if (key === 'db') {
    const db = DB_PROVIDER_BY_FLAG[value.toLowerCase()];
    if (!db) {
      throw new Error(`Unsupported database value: ${value}.`);
    }
    parsed.dbType = db.type;
    parsed.dbProvider = db.provider;
    return;
  }

  if (key === 'auth') {
    parsed.auth = normalizeAuth(value);
    return;
  }

  if (key === 'ui') {
    parsed.ui = normalizeChoice(value, ['shadcn', 'radix', 'chakra', 'none'], 'UI components');
    return;
  }

  if (key === 'state') {
    parsed.state = normalizeChoice(value, ['zustand', 'jotai', 'redux', 'none'], 'state management');
    return;
  }

  if (key === 'plugins') {
    parsed.plugins = value
      .split(',')
      .map((plugin) => plugin.trim())
      .filter(Boolean);
    return;
  }

  if (key === 'db-runtime') {
    parsed.dbRuntime = normalizeChoice(value, ['cloud', 'local', 'mix'], 'database runtime');
    return;
  }

  if (key === 'local-db') {
    parsed.localDb = normalizeChoice(value, ['sqlite', 'docker-postgresql', 'none'], 'local database');
    return;
  }

  throw new Error(`Unknown flag: --${key}.`);
}

function normalizeChoice(value, allowed, label) {
  const normalized = value.toLowerCase();
  if (!allowed.includes(normalized)) {
    throw new Error(`Unsupported ${label} value: ${value}.`);
  }
  return normalized;
}

function normalizeAuth(value) {
  const aliases = {
    nextauth: 'nextauth',
    'next-auth': 'nextauth',
    clerk: 'clerk',
    firebase: 'firebase',
    'firebase-auth': 'firebase',
    supabase: 'supabase',
    'supabase-auth': 'supabase',
    none: 'none',
    auto: 'auto'
  };

  const normalized = aliases[value.toLowerCase()];
  if (!normalized) {
    throw new Error(`Unsupported auth value: ${value}.`);
  }

  return normalized;
}

function normalizeAnswers(input) {
  const dbProvider = input.dbProvider || 'none';
  const database = {
    type: input.dbType || 'none',
    provider: dbProvider,
    runtime: input.dbRuntime || 'none',
    local: input.localDb || 'none'
  };

  let auth = input.auth || 'none';
  if (auth === 'auto') {
    auth = preferredAuthForProvider(dbProvider);
  }

  return {
    projectName: input.projectName,
    language: input.language || 'typescript',
    database,
    auth,
    ui: input.ui || 'none',
    state: input.state || 'none',
    plugins: uniquePlugins(input.plugins || []),
    modelRouting: input.modelRouting !== false,
    telemetry: Boolean(input.telemetry),
    dryRun: Boolean(input.dryRun),
    runInstall: input.runInstall !== false,
    runGitInit: input.runGitInit !== false,
    interactive: Boolean(input.interactive)
  };
}

function preferredAuthForProvider(provider) {
  if (provider === 'firebase-firestore') {
    return 'firebase';
  }

  if (provider === 'postgresql-supabase') {
    return 'supabase';
  }

  return 'none';
}

function uniquePlugins(plugins) {
  const allowed = new Set(OPTIONAL_PLUGINS);
  return [...new Set(plugins)].filter((plugin) => allowed.has(plugin));
}

async function promptForAnswers(initial = {}) {
  const prompts = require('@clack/prompts');
  const {
    cancel,
    confirm,
    intro,
    isCancel,
    multiselect,
    note,
    select,
    text
  } = prompts;

  intro('create-ai-app');

  const projectName = await text({
    message: 'Project name?',
    placeholder: 'my-ai-app',
    validate: validateProjectName
  });
  handleCancel(projectName, cancel, 'Setup cancelled.');

  const language = await select({
    message: 'Language?',
    options: [
      { value: 'typescript', label: 'TypeScript' },
      { value: 'javascript', label: 'JavaScript' }
    ],
    initialValue: 'typescript'
  });
  handleCancel(language, cancel, 'Setup cancelled.');

  const dbType = await select({
    message: 'Database type?',
    options: [
      { value: 'sql', label: 'SQL' },
      { value: 'nosql', label: 'NoSQL' },
      { value: 'graph', label: 'Graph' },
      { value: 'none', label: 'None' }
    ],
    initialValue: 'sql'
  });
  handleCancel(dbType, cancel, 'Setup cancelled.');

  let dbProvider = 'none';
  let dbRuntime = 'none';
  let localDb = 'none';

  if (dbType !== 'none') {
    dbProvider = await select({
      message: 'Provider?',
      options: providerOptions(dbType),
      initialValue: providerOptions(dbType)[0].value
    });
    handleCancel(dbProvider, cancel, 'Setup cancelled.');

    dbRuntime = await select({
      message: 'Where will it run?',
      options: [
        { value: 'cloud', label: 'Cloud only' },
        { value: 'local', label: 'Local only' },
        { value: 'mix', label: 'Mix' }
      ],
      initialValue: 'cloud'
    });
    handleCancel(dbRuntime, cancel, 'Setup cancelled.');

    if (dbRuntime === 'local' || dbRuntime === 'mix') {
      localDb = await select({
        message: 'Local DB?',
        options: [
          { value: 'sqlite', label: 'SQLite (zero-config)' },
          { value: 'docker-postgresql', label: 'Docker PostgreSQL' }
        ],
        initialValue: 'sqlite'
      });
      handleCancel(localDb, cancel, 'Setup cancelled.');
    }
  }

  const auth = await select({
    message: 'Authentication?',
    options: authOptions(dbProvider),
    initialValue: authOptions(dbProvider)[0].value
  });
  handleCancel(auth, cancel, 'Setup cancelled.');

  const ui = await select({
    message: 'UI components?',
    options: [
      { value: 'shadcn', label: 'shadcn/ui' },
      { value: 'radix', label: 'Radix' },
      { value: 'chakra', label: 'Chakra' },
      { value: 'none', label: 'None' }
    ],
    initialValue: 'shadcn'
  });
  handleCancel(ui, cancel, 'Setup cancelled.');

  const state = await select({
    message: 'State management?',
    options: [
      { value: 'zustand', label: 'Zustand' },
      { value: 'jotai', label: 'Jotai' },
      { value: 'redux', label: 'Redux' },
      { value: 'none', label: 'None' }
    ],
    initialValue: 'zustand'
  });
  handleCancel(state, cancel, 'Setup cancelled.');

  note(
    `${CORE_PLUGINS.join(', ')} are always enabled.`,
    'Claude Code plugins'
  );

  const plugins = await multiselect({
    message: 'Claude Code plugins?',
    options: OPTIONAL_PLUGINS.map((plugin) => ({ value: plugin, label: plugin })),
    required: false
  });
  if (isCancel(plugins)) {
    cancel('Setup cancelled.');
    process.exit(0);
  }

  const modelRouting = await confirm({
    message: 'Include model tier routing table in CLAUDE.md?',
    initialValue: true
  });
  handleCancel(modelRouting, cancel, 'Setup cancelled.');

  const telemetry = await confirm({
    message: 'Share anonymous telemetry to improve create-ai-app?',
    initialValue: true
  });
  handleCancel(telemetry, cancel, 'Setup cancelled.');

  return normalizeAnswers({
    ...initial,
    projectName,
    language,
    dbType,
    dbProvider,
    dbRuntime,
    localDb,
    auth,
    ui,
    state,
    plugins,
    modelRouting,
    telemetry,
    interactive: true
  });
}

function providerOptions(dbType) {
  if (dbType === 'sql') {
    return [
      { value: 'postgresql-supabase', label: 'PostgreSQL - Supabase' },
      { value: 'postgresql-planetscale', label: 'PostgreSQL - PlanetScale' },
      { value: 'postgresql-docker', label: 'PostgreSQL - Docker' },
      { value: 'mysql', label: 'MySQL' }
    ];
  }

  if (dbType === 'nosql') {
    return [
      { value: 'mongodb', label: 'MongoDB' },
      { value: 'firebase-firestore', label: 'Firebase - Firestore' }
    ];
  }

  return [{ value: 'neo4j', label: 'Neo4j' }];
}

function authOptions(dbProvider) {
  const base = [
    { value: 'nextauth', label: 'NextAuth' },
    { value: 'clerk', label: 'Clerk' },
    { value: 'firebase', label: 'Firebase Auth' },
    { value: 'supabase', label: 'Supabase Auth' },
    { value: 'none', label: 'None' }
  ];

  if (dbProvider === 'firebase-firestore') {
    return moveFirst(base, 'firebase');
  }

  if (dbProvider === 'postgresql-supabase') {
    return moveFirst(base, 'supabase');
  }

  return base;
}

function moveFirst(options, value) {
  return [
    options.find((option) => option.value === value),
    ...options.filter((option) => option.value !== value)
  ];
}

function handleCancel(value, cancel, message) {
  const { isCancel } = require('@clack/prompts');
  if (isCancel(value)) {
    cancel(message);
    process.exit(0);
  }
}

function helpText() {
  return `create-ai-app

Usage:
  npx create-ai-app
  npx create-ai-app my-app --ts --db postgres --auth clerk

Options:
  --help, -h             Show help
  --version, -v          Show version
  --ts                   Generate a TypeScript app
  --js                   Generate a JavaScript app
  --db <value>           postgres, supabase, planetscale, docker-postgres, mysql, mongodb, firestore, neo4j, none
  --auth <value>         nextauth, clerk, firebase, supabase, none
  --ui <value>           shadcn, radix, chakra, none
  --state <value>        zustand, jotai, redux, none
  --plugins <list>       Comma-separated optional Claude Code plugins
  --model-routing        Include model tier routing table
  --no-model-routing     Omit model tier routing table
  --telemetry            Opt in to anonymous telemetry
  --no-telemetry         Opt out of anonymous telemetry
  --dry-run              Preview generated files without writing
  --no-update-notifier   Skip the startup update check
`;
}

async function runCli(argv = process.argv.slice(2), options = {}) {
  const parsed = parseArgs(argv);
  const pkg = require('../package.json');

  if (parsed.help) {
    console.log(helpText());
    return;
  }

  if (parsed.version) {
    console.log(pkg.version);
    return;
  }

  if (!parsed.noUpdateNotifier) {
    notifyForUpdates();
  }

  const answers = parsed.interactive ? await promptForAnswers(parsed) : parsed;
  const validationError = validateProjectName(answers.projectName);
  if (validationError) {
    throw new Error(validationError);
  }

  const result = await generateProject({
    answers,
    cwd: options.cwd || process.cwd(),
    dryRun: answers.dryRun,
    runInstall: answers.runInstall && !process.env.CREATE_AI_APP_SKIP_INSTALL,
    runGitInit: answers.runGitInit,
    writeGlobalSettings: !answers.dryRun
  });

  await sendTelemetry(answers, {
    packageVersion: pkg.version
  });

  if (answers.dryRun) {
    console.log(`Dry run: ${answers.projectName}`);
    for (const file of result.files) {
      console.log(`- ${file}`);
    }
    return;
  }

  const relativeTarget = path.relative(options.cwd || process.cwd(), result.targetDir) || answers.projectName;
  console.log(`\u2705 ${answers.projectName} is ready!`);
  console.log('Next steps:');
  console.log(`cd ${relativeTarget}`);
  console.log('Fill in .env (see .env.example for required keys)');
  console.log('npm run dev');
  console.log('Tip: Run this prompt to complete your CLAUDE.md:');
  console.log('"Describe what this app does, its target users, and its core features so I can complete the CLAUDE.md."');
}

function notifyForUpdates() {
  try {
    const updateNotifierModule = require('update-notifier');
    const updateNotifier = updateNotifierModule.default || updateNotifierModule;
    const pkg = require('../package.json');
    updateNotifier({ pkg }).notify();
  } catch (_error) {
    // Update checks should never block scaffolding.
  }
}

module.exports = {
  CORE_PLUGINS,
  OPTIONAL_PLUGINS,
  authOptions,
  helpText,
  normalizeAnswers,
  parseArgs,
  promptForAnswers,
  runCli,
  validateProjectName
};
