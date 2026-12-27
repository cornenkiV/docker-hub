import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
    projects: [
      {
        extends: true,
        test: {
          name: 'unit',
          include: ['src/**/*.spec.ts'],
        },
      },
      {
        extends: true,
        test: {
          name: 'e2e',
          include: ['test/**/*.e2e-spec.ts'],
          fileParallelism: false,
          env: {
            APP_VERSION: 'e2e',
            DATABASE_URL:
              process.env.TEST_DATABASE_URL ??
              'postgres://docker_hub:docker_hub@localhost:5433/docker_hub_test',
            SUPERADMIN_PASSWORD_FILE: 'test/.tmp/superadmin-password.txt',
          },
        },
      },
    ],
  },
});
