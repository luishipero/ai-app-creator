const fs = require('fs-extra');
const Handlebars = require('handlebars');
const path = require('node:path');

const { buildClaudeSettings, writeGlobalClaudeSettings } = require('./settings');
const { buildPackageJson } = require('./utils/packageJson');

const TEMPLATE_ROOT = path.join(__dirname, 'templates');

Handlebars.registerHelper('eq', (left, right) => left === right);

async function generateProject(options) {
  const {
    answers,
    cwd = process.cwd(),
    dryRun = false,
    runInstall = true,
    runGitInit = true,
    writeGlobalSettings = true
  } = options;

  const targetDir = path.join(cwd, answers.projectName);

  if (!dryRun && await fs.pathExists(targetDir)) {
    throw new Error(`Directory "${answers.projectName}" already exists. Aborting before writing files.`);
  }

  const files = await buildFileDefinitions(answers);
  const relativeFiles = files.map((file) => file.path);

  if (dryRun) {
    return {
      dryRun: true,
      targetDir,
      files: relativeFiles
    };
  }

  let wroteProjectFiles = false;
  try {
    for (const file of files) {
      await fs.outputFile(path.join(targetDir, file.path), file.content);
      wroteProjectFiles = true;
    }
  } catch (error) {
    if (wroteProjectFiles) {
      await fs.remove(targetDir);
    }
    throw error;
  }

  const commands = [];

  if (runGitInit) {
    commands.push(runCommand('git', ['init'], targetDir));
  }

  if (runInstall) {
    const npmCommand = process.platform === 'win32' ? 'npm.cmd' : 'npm';
    commands.push(runCommand(npmCommand, ['install'], targetDir));
  }

  for (const command of commands) {
    await command;
  }

  let globalSettings = null;
  if (writeGlobalSettings) {
    globalSettings = await writeGlobalClaudeSettings(answers.plugins);
  }

  return {
    dryRun: false,
    targetDir,
    files: relativeFiles,
    globalSettings
  };
}

async function buildFileDefinitions(answers) {
  const extension = answers.language === 'typescript' ? 'tsx' : 'jsx';
  const data = templateData(answers);
  const packageJson = buildPackageJson(answers);
  const settings = buildClaudeSettings(answers.plugins);

  const definitions = [
    ['CLAUDE.md', await renderTemplate('claude/CLAUDE.md.hbs', data)],
    ['learnings.md', await renderTemplate('base/learnings.md.hbs', data)],
    ['.claude/settings.json', `${JSON.stringify(settings, null, 2)}\n`],
    ['.env.example', buildEnvExample(answers)],
    ['.gitignore', await renderTemplate('base/gitignore.hbs', data)],
    ['.eslintrc.json', await renderTemplate('base/eslintrc.json.hbs', data)],
    ['.prettierrc', await renderTemplate('base/prettierrc.hbs', data)],
    ['postcss.config.mjs', await renderTemplate('base/postcss.config.mjs.hbs', data)],
    ['tailwind.config.ts', await renderTemplate('base/tailwind.config.ts.hbs', data)],
    ['package.json', `${JSON.stringify(packageJson, null, 2)}\n`],
    ['public/next.svg', await renderTemplate('base/next.svg.hbs', data)],
    ['public/vercel.svg', await renderTemplate('base/vercel.svg.hbs', data)],
    [`src/app/layout.${extension}`, await renderTemplate(`base/layout.${extension}.hbs`, data)],
    [`src/app/page.${extension}`, await renderTemplate(`base/page.${extension}.hbs`, data)],
    ['src/app/globals.css', await renderTemplate('base/globals.css.hbs', data)],
    ['src/components/Context.md', await renderTemplate('claude/Context.md.hbs', { moduleName: 'Components', bucket: 'components' })],
    ['src/hooks/Context.md', await renderTemplate('claude/Context.md.hbs', { moduleName: 'Hooks', bucket: 'hooks' })]
  ];

  if (answers.language === 'typescript') {
    definitions.splice(8, 0, ['tsconfig.json', await renderTemplate('base/tsconfig.json.hbs', data)]);
  }

  return definitions.map(([relativePath, content]) => ({
    path: normalizePath(relativePath),
    content
  }));
}

function templateData(answers) {
  return {
    ...answers,
    projectTitle: titleize(answers.projectName),
    languageLabel: answers.language === 'typescript' ? 'TypeScript' : 'JavaScript',
    databaseLabel: databaseLabel(answers.database),
    authLabel: authLabel(answers.auth),
    uiLabel: uiLabel(answers.ui),
    stateLabel: stateLabel(answers.state),
    selectedPlugins: [
      'superpowers',
      'web-development/react-best-practices',
      ...answers.plugins
    ],
    hardProhibitions: hardProhibitions(answers),
    includeModelRouting: answers.modelRouting
  };
}

async function renderTemplate(relativePath, data) {
  const source = await fs.readFile(path.join(TEMPLATE_ROOT, relativePath), 'utf8');
  const template = Handlebars.compile(source, { noEscape: true });
  return template(data);
}

function buildEnvExample(answers) {
  const lines = [];
  const add = (line) => {
    if (!lines.includes(line)) {
      lines.push(line);
    }
  };

  if (answers.database.type !== 'none') {
    add('# Database');
  }

  if (answers.database.provider === 'postgresql-supabase') {
    add('DATABASE_URL=');
    add('NEXT_PUBLIC_SUPABASE_URL=');
    add('NEXT_PUBLIC_SUPABASE_ANON_KEY=');
  }

  if (answers.database.provider === 'postgresql-planetscale') {
    add('DATABASE_URL=');
  }

  if (answers.database.provider === 'postgresql-docker') {
    add('DATABASE_URL=postgresql://postgres:postgres@localhost:5432/app');
  }

  if (answers.database.provider === 'mysql') {
    add('DATABASE_URL=mysql://root:password@localhost:3306/app');
  }

  if (answers.database.provider === 'mongodb') {
    add('MONGODB_URI=');
  }

  if (answers.database.provider === 'firebase-firestore') {
    add('NEXT_PUBLIC_FIREBASE_API_KEY=');
    add('NEXT_PUBLIC_FIREBASE_PROJECT_ID=');
  }

  if (answers.database.provider === 'neo4j') {
    add('NEO4J_URI=');
    add('NEO4J_USERNAME=');
    add('NEO4J_PASSWORD=');
  }

  if (answers.database.local === 'sqlite') {
    add('LOCAL_DATABASE_URL=file:./dev.db');
  }

  if (answers.auth !== 'none') {
    if (lines.length > 0) {
      add('');
    }
    add(`# Auth (${authLabel(answers.auth)})`);
  }

  if (answers.auth === 'nextauth') {
    add('NEXTAUTH_SECRET=');
    add('NEXTAUTH_URL=http://localhost:3000');
  }

  if (answers.auth === 'clerk') {
    add('NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY=');
    add('CLERK_SECRET_KEY=');
  }

  if (answers.auth === 'firebase') {
    add('NEXT_PUBLIC_FIREBASE_API_KEY=');
    add('NEXT_PUBLIC_FIREBASE_PROJECT_ID=');
    add('NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN=');
  }

  if (answers.auth === 'supabase') {
    add('NEXT_PUBLIC_SUPABASE_URL=');
    add('NEXT_PUBLIC_SUPABASE_ANON_KEY=');
  }

  return `${lines.join('\n')}\n`;
}

function hardProhibitions(answers) {
  const lines = [
    'Do not use the Pages Router; this app uses the Next.js App Router only.',
    'Do not create a source module without adding its Context.md.',
    'Do not add a test suite without wiring the matching npm run test:* script.',
    'Do not commit secrets or filled .env values.'
  ];

  if (answers.database.type !== 'none') {
    lines.push('Do not mock the database for integration tests; use the configured provider or local database target.');
  }

  if (answers.auth !== 'none') {
    lines.push(`Do not bypass ${authLabel(answers.auth)} in protected server-side flows.`);
  }

  if (answers.ui !== 'none') {
    lines.push(`Do not mix another component system into ${uiLabel(answers.ui)} flows without updating this contract.`);
  }

  return lines;
}

function titleize(value) {
  return value
    .split(/[-_]/)
    .filter(Boolean)
    .map((part) => part.charAt(0).toUpperCase() + part.slice(1))
    .join(' ');
}

function databaseLabel(database) {
  const labels = {
    none: 'None',
    'postgresql-supabase': 'PostgreSQL - Supabase',
    'postgresql-planetscale': 'PostgreSQL - PlanetScale',
    'postgresql-docker': 'PostgreSQL - Docker',
    mysql: 'MySQL',
    mongodb: 'MongoDB',
    'firebase-firestore': 'Firebase - Firestore',
    neo4j: 'Neo4j'
  };

  if (database.provider === 'none') {
    return 'None';
  }

  return `${labels[database.provider] || database.provider} (${database.runtime})`;
}

function authLabel(auth) {
  return {
    nextauth: 'NextAuth',
    clerk: 'Clerk',
    firebase: 'Firebase Auth',
    supabase: 'Supabase Auth',
    none: 'None'
  }[auth] || auth;
}

function uiLabel(ui) {
  return {
    shadcn: 'shadcn/ui',
    radix: 'Radix',
    chakra: 'Chakra',
    none: 'None'
  }[ui] || ui;
}

function stateLabel(state) {
  return {
    zustand: 'Zustand',
    jotai: 'Jotai',
    redux: 'Redux',
    none: 'None'
  }[state] || state;
}

function normalizePath(relativePath) {
  return relativePath.split(path.sep).join('/');
}

async function runCommand(command, args, cwd) {
  const { execa } = await import('execa');
  await execa(command, args, {
    cwd,
    stdio: 'inherit'
  });
}

module.exports = {
  buildEnvExample,
  buildFileDefinitions,
  generateProject,
  hardProhibitions
};
