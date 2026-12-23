// npm run lint : 정의 안 된 이름, 안 쓰는 import·변수, 같은 이름 두 번 선언 등을 잡는다
import globals from 'globals';
export default [{
  files: ['js/**/*.js'],
  languageOptions: { ecmaVersion: 2024, sourceType: 'module', globals: { ...globals.browser } },
  rules: {
    'no-undef': 'error', 'no-unused-vars': ['error', { args: 'none', caughtErrors: 'none', ignoreRestSiblings: true }], 'no-redeclare': 'error', 'no-dupe-keys': 'error',
    'no-const-assign': 'error', 'no-import-assign': 'error', 'no-unreachable': 'error', 'no-self-assign': 'error',
  },
}];
