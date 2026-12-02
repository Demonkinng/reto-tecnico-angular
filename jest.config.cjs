const { createEsmPreset } = require('jest-preset-angular/presets');
module.exports = {
  ...createEsmPreset({ tsconfig: 'tsconfig.spec.json' }),
  testEnvironment: 'jest-preset-angular/build/environments/jest-jsdom-env.js',
  testMatch: ['<rootDir>/src/**/*.spec.ts'],
  setupFilesAfterEnv: ['<rootDir>/setup-jest.ts'],
  collectCoverageFrom: ['src/app/**/*.ts', '!src/app/**/*.fixture.ts', '!src/app/app.config.ts', '!src/app/app.routes.ts'],
  coverageProvider: 'v8',
  coverageThreshold: { global: { branches: 70, functions: 70, lines: 70, statements: 70 } },
};
