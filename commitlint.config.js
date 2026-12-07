export default {
  extends: ['@commitlint/config-conventional'],
  rules: {
    'subject-case': [0],
    'scope-enum': [
      1,
      'always',
      ['server', 'blocks', 'world', 'editor', 'screen', 'shared', 'docs'],
    ],
  },
};
