import { execFileSync } from 'node:child_process';

const releaseAnalysisCases = [
  { message: 'feat: add a thing', expectedReleaseType: 'minor' },
  { message: 'fix: correct a thing', expectedReleaseType: 'patch' },
  { message: 'feat!: drop a thing', expectedReleaseType: 'major' },
  {
    message: 'feat: add a thing\n\nBREAKING CHANGE: change the API',
    expectedReleaseType: 'major',
  },
  { message: 'docs: update readme', expectedReleaseType: null },
] as const;

test('commit messages map to the expected release types', () => {
  const pluginPath = require.resolve('@semantic-release/commit-analyzer');
  const script = `
    import { readFileSync } from 'node:fs';
    import { analyzeCommits } from ${JSON.stringify(pluginPath)};

    const cases = JSON.parse(readFileSync(0, 'utf8'));
    const logger = { log() {}, error() {} };
    const results = [];

    for (const { message } of cases) {
      results.push(await analyzeCommits(
        { preset: 'conventionalcommits' },
        { commits: [{ hash: 'test-hash', message }], logger },
      ));
    }

    process.stdout.write(JSON.stringify(results));
  `;
  const output = execFileSync(
    'node',
    ['--input-type=module', '--eval', script],
    {
      encoding: 'utf8',
      input: JSON.stringify(releaseAnalysisCases),
    },
  );
  const parsedReleaseTypes: unknown = JSON.parse(output);
  if (!Array.isArray(parsedReleaseTypes)) {
    throw new Error('Release analysis output was not an array');
  }
  const releaseTypes = parsedReleaseTypes;

  releaseAnalysisCases.forEach(({ expectedReleaseType }, index) => {
    expect(releaseTypes[index]).toBe(expectedReleaseType);
  });
});
