function buildPackageJson(answers) {
  const pkg = {
    name: answers.projectName,
    version: '0.1.0',
    private: true,
    scripts: {
      dev: 'next dev',
      build: 'next build',
      start: 'next start',
      lint: 'next lint',
      test: 'vitest run',
      'test:watch': 'vitest',
      'test:components': 'vitest run tests/components',
      'test:hooks': 'vitest run tests/hooks'
    },
    dependencies: {
      next: 'latest',
      react: 'latest',
      'react-dom': 'latest'
    },
    devDependencies: {
      '@tailwindcss/postcss': 'latest',
      '@vitejs/plugin-react': 'latest',
      autoprefixer: 'latest',
      eslint: 'latest',
      'eslint-config-next': 'latest',
      jsdom: 'latest',
      postcss: 'latest',
      prettier: 'latest',
      tailwindcss: 'latest',
      vitest: 'latest'
    },
    overrides: {
      postcss: 'latest'
    }
  };

  addDatabaseDependencies(pkg, answers);
  addAuthDependencies(pkg, answers.auth);
  addUiDependencies(pkg, answers.ui);
  addStateDependencies(pkg, answers.state);

  if (answers.language === 'typescript') {
    Object.assign(pkg.devDependencies, {
      '@types/node': 'latest',
      '@types/react': 'latest',
      '@types/react-dom': 'latest',
      typescript: 'latest'
    });
  }

  pkg.dependencies = sortObject(pkg.dependencies);
  pkg.devDependencies = sortObject(pkg.devDependencies);

  return pkg;
}

function addDatabaseDependencies(pkg, answers) {
  const provider = answers.database.provider;

  if (provider === 'postgresql-supabase') {
    pkg.dependencies['@supabase/supabase-js'] = 'latest';
  }

  if (provider === 'postgresql-planetscale') {
    pkg.dependencies['@planetscale/database'] = 'latest';
  }

  if (provider === 'postgresql-docker') {
    pkg.dependencies.pg = 'latest';
  }

  if (provider === 'mysql') {
    pkg.dependencies.mysql2 = 'latest';
  }

  if (provider === 'mongodb') {
    pkg.dependencies.mongodb = 'latest';
  }

  if (provider === 'firebase-firestore') {
    pkg.dependencies.firebase = 'latest';
  }

  if (provider === 'neo4j') {
    pkg.dependencies['neo4j-driver'] = 'latest';
  }

  if (answers.database.local === 'sqlite') {
    pkg.dependencies['better-sqlite3'] = 'latest';
  }
}

function addAuthDependencies(pkg, auth) {
  if (auth === 'nextauth') {
    pkg.dependencies['next-auth'] = 'latest';
  }

  if (auth === 'clerk') {
    pkg.dependencies['@clerk/nextjs'] = 'latest';
  }

  if (auth === 'firebase') {
    pkg.dependencies.firebase = 'latest';
  }

  if (auth === 'supabase') {
    pkg.dependencies['@supabase/supabase-js'] = 'latest';
  }
}

function addUiDependencies(pkg, ui) {
  if (ui === 'shadcn') {
    Object.assign(pkg.dependencies, {
      'class-variance-authority': 'latest',
      clsx: 'latest',
      'lucide-react': 'latest',
      'tailwind-merge': 'latest'
    });
  }

  if (ui === 'radix') {
    Object.assign(pkg.dependencies, {
      '@radix-ui/react-dialog': 'latest',
      '@radix-ui/react-slot': 'latest'
    });
  }

  if (ui === 'chakra') {
    Object.assign(pkg.dependencies, {
      '@chakra-ui/react': 'latest',
      '@emotion/react': 'latest',
      '@emotion/styled': 'latest',
      'framer-motion': 'latest'
    });
  }
}

function addStateDependencies(pkg, state) {
  if (state === 'zustand') {
    pkg.dependencies.zustand = 'latest';
  }

  if (state === 'jotai') {
    pkg.dependencies.jotai = 'latest';
  }

  if (state === 'redux') {
    Object.assign(pkg.dependencies, {
      '@reduxjs/toolkit': 'latest',
      'react-redux': 'latest'
    });
  }
}

function sortObject(object) {
  return Object.keys(object)
    .sort()
    .reduce((sorted, key) => {
      sorted[key] = object[key];
      return sorted;
    }, {});
}

module.exports = {
  buildPackageJson
};
