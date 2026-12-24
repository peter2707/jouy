// Tests that need PostgreSQL. They use their own database, never the development one.
const { jest: base } = require('./package.json');

module.exports = {
  ...base,
  testRegex: '\\.db\\.spec\\.ts$',
  maxWorkers: 1, // the test files share one database
  globalSetup: '<rootDir>/../test/db-setup.ts',
};
