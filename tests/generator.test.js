const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs/promises');
const os = require('node:os');
const path = require('node:path');

const { generateProject } = require('../src/generator');

function answers(overrides = {}) {
  return {
    projectName: 'sample-ai-app',
    language: 'typescript',
    database: {
      type: 'sql',
      provider: 'postgresql-supabase',
      runtime: 'mix',
      local: 'sqlite'
    },
    auth: 'clerk',
    ui: 'shadcn',
    state: 'zustand',
    plugins: ['gitnexus'],
    modelRouting: true,
    telemetry: false,
    ...overrides
  };
}

test('generateProject dry-run lists generated files without writing them', async () => {
  const tmp = await fs.mkdtemp(path.join(os.tmpdir(), 'create-ai-app-'));
  const result = await generateProject({
    answers: answers(),
    cwd: tmp,
    dryRun: true,
    writeGlobalSettings: false,
    runInstall: false,
    runGitInit: false
  });

  assert.equal(result.targetDir, path.join(tmp, 'sample-ai-app'));
  assert.ok(result.files.includes('CLAUDE.md'));
  assert.ok(result.files.includes('.claude/settings.json'));
  assert.ok(result.files.includes('src/components/Context.md'));

  await assert.rejects(
    fs.stat(path.join(tmp, 'sample-ai-app')),
    /ENOENT/
  );
});

test('generateProject writes the approved scaffold files and selected stack content', async () => {
  const tmp = await fs.mkdtemp(path.join(os.tmpdir(), 'create-ai-app-'));
  const result = await generateProject({
    answers: answers(),
    cwd: tmp,
    dryRun: false,
    writeGlobalSettings: false,
    runInstall: false,
    runGitInit: false
  });

  const target = result.targetDir;
  const requiredFiles = [
    'CLAUDE.md',
    'learnings.md',
    '.claude/settings.json',
    '.env.example',
    '.gitignore',
    '.eslintrc.json',
    '.prettierrc',
    'postcss.config.mjs',
    'tailwind.config.ts',
    'tsconfig.json',
    'package.json',
    'public/next.svg',
    'public/vercel.svg',
    'src/app/layout.tsx',
    'src/app/page.tsx',
    'src/app/globals.css',
    'src/components/Context.md',
    'src/hooks/Context.md'
  ];

  for (const file of requiredFiles) {
    await fs.stat(path.join(target, file));
  }

  const claude = await fs.readFile(path.join(target, 'CLAUDE.md'), 'utf8');
  assert.match(claude, /3-Layer Architecture/);
  assert.match(claude, /Model Tier Routing Table/);
  assert.match(claude, /Never create a module without its Context.md/);
  assert.match(claude, /Clerk/);

  const env = await fs.readFile(path.join(target, '.env.example'), 'utf8');
  assert.match(env, /DATABASE_URL=/);
  assert.match(env, /NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY=/);

  const page = await fs.readFile(path.join(target, 'src/app/page.tsx'), 'utf8');
  assert.match(page, /import Image from 'next\/image'/);
  assert.match(page, /To get started, edit the page\.tsx file\./);
  assert.match(page, /Looking for a starting point or more instructions\?<br \/>/);
  assert.match(page, /https:\/\/vercel\.com\/templates\?framework=next\.js/);
  assert.match(page, /Deploy Now/);
  assert.match(page, /Documentation/);
  assert.match(page, /const imageStyle = \{ height: 'auto' \}/);
  assert.match(page, /style=\{imageStyle\}/);

  const layout = await fs.readFile(path.join(target, 'src/app/layout.tsx'), 'utf8');
  assert.match(layout, /className="h-full antialiased"/);
  assert.match(layout, /className="min-h-full flex flex-col"/);

  const globals = await fs.readFile(path.join(target, 'src/app/globals.css'), 'utf8');
  assert.match(globals, /@import "tailwindcss"/);
  assert.match(globals, /--color-foreground: var\(--foreground\)/);

  const nextLogo = await fs.readFile(path.join(target, 'public/next.svg'), 'utf8');
  assert.equal(
    nextLogo.trim(),
    '<svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 394 80"><path fill="#000" d="M262 0h68.5v12.7h-27.2v66.6h-13.6V12.7H262V0ZM149 0v12.7H94v20.4h44.3v12.6H94v21h55v12.6H80.5V0h68.7zm34.3 0h-17.8l63.8 79.4h17.9l-32-39.7 32-39.6h-17.9l-23 28.6-23-28.6zm18.3 56.7-9-11-27.1 33.7h17.8l18.3-22.7z"/><path fill="#000" d="M81 79.3 17 0H0v79.3h13.6V17l50.2 62.3H81Zm252.6-.4c-1 0-1.8-.4-2.5-1s-1.1-1.6-1.1-2.6.3-1.8 1-2.5 1.6-1 2.6-1 1.8.3 2.5 1a3.4 3.4 0 0 1 .6 4.3 3.7 3.7 0 0 1-3 1.8zm23.2-33.5h6v23.3c0 2.1-.4 4-1.3 5.5a9.1 9.1 0 0 1-3.8 3.5c-1.6.8-3.5 1.3-5.7 1.3-2 0-3.7-.4-5.3-1s-2.8-1.8-3.7-3.2c-.9-1.3-1.4-3-1.4-5h6c.1.8.3 1.6.7 2.2s1 1.2 1.6 1.5c.7.4 1.5.5 2.4.5 1 0 1.8-.2 2.4-.6a4 4 0 0 0 1.6-1.8c.3-.8.5-1.8.5-3V45.5zm30.9 9.1a4.4 4.4 0 0 0-2-3.3 7.5 7.5 0 0 0-4.3-1.1c-1.3 0-2.4.2-3.3.5-.9.4-1.6 1-2 1.6a3.5 3.5 0 0 0-.3 4c.3.5.7.9 1.3 1.2l1.8 1 2 .5 3.2.8c1.3.3 2.5.7 3.7 1.2a13 13 0 0 1 3.2 1.8 8.1 8.1 0 0 1 3 6.5c0 2-.5 3.7-1.5 5.1a10 10 0 0 1-4.4 3.5c-1.8.8-4.1 1.2-6.8 1.2-2.6 0-4.9-.4-6.8-1.2-2-.8-3.4-2-4.5-3.5a10 10 0 0 1-1.7-5.6h6a5 5 0 0 0 3.5 4.6c1 .4 2.2.6 3.4.6 1.3 0 2.5-.2 3.5-.6 1-.4 1.8-1 2.4-1.7a4 4 0 0 0 .8-2.4c0-.9-.2-1.6-.7-2.2a11 11 0 0 0-2.1-1.4l-3.2-1-3.8-1c-2.8-.7-5-1.7-6.6-3.2a7.2 7.2 0 0 1-2.4-5.7 8 8 0 0 1 1.7-5 10 10 0 0 1 4.3-3.5c2-.8 4-1.2 6.4-1.2 2.3 0 4.4.4 6.2 1.2 1.8.8 3.2 2 4.3 3.4 1 1.4 1.5 3 1.5 5h-5.8z"/></svg>'
  );

  const settings = JSON.parse(
    await fs.readFile(path.join(target, '.claude/settings.json'), 'utf8')
  );
  assert.equal(settings.plugins.superpowers.enabled, true);
  assert.equal(settings.plugins.gitnexus.enabled, true);
});

test('generateProject aborts before writing if the target directory exists', async () => {
  const tmp = await fs.mkdtemp(path.join(os.tmpdir(), 'create-ai-app-'));
  await fs.mkdir(path.join(tmp, 'sample-ai-app'));

  await assert.rejects(
    generateProject({
      answers: answers(),
      cwd: tmp,
      dryRun: false,
      writeGlobalSettings: false,
      runInstall: false,
      runGitInit: false
    }),
    /already exists/
  );
});
