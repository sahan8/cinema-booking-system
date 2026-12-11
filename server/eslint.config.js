const js = require('@eslint/js');
const globals = require('globals');

module.exports = [
  js.configs.recommended,
  {
    files: ['**/*.js'],
    languageOptions: {
      sourceType: 'commonjs',
      globals: { ...globals.node, ...globals.jest },
    },
    rules: {
      // Allow unused arguments that start with _ (e.g. Express error handler's _next)
      'no-unused-vars': ['error', { argsIgnorePattern: '^_' }],
    },
  },
];