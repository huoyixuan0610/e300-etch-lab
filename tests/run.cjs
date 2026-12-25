// No installation required for the default suite. Optional: --browser.
const { spawnSync } = require('node:child_process');
const path = require('node:path');
const tests = process.argv.includes('--browser')
  ? [['switch-test'], ['switch-test', '--webgl'], ['smoke'], ['lab-smoke'], ['desk-test'], ['follow'], ['motion']]
  : [['test'], ['playback'], ['pilot'], ['transport'], ['challenge'], ['holdout']];

for (const [name, ...args] of tests) {
  console.log('\nRunning', name, ...args);
  const file = path.join(__dirname, name + '.cjs');
  const result = spawnSync(process.execPath, [file, ...args], { stdio: 'inherit' });
  if (result.error) throw result.error;
  if (result.status !== 0) process.exit(result.status || 1);
}
console.log('\nPASS', tests.length, 'suites');
