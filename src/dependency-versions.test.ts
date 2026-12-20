import fs, { readFileSync } from 'fs';
import path from 'path';

type LockfilePackageEntry = {
  path: string;
  version: string;
};

const readInstalledPackageVersion = (packageJsonModulePath: string): string => {
  const resolvedPath = require.resolve(packageJsonModulePath);
  const parsedManifest: unknown = JSON.parse(
    readFileSync(resolvedPath, 'utf8'),
  );
  if (typeof parsedManifest !== 'object' || parsedManifest === null) {
    throw new Error(`${packageJsonModulePath} did not resolve to an object`);
  }
  if (!('version' in parsedManifest)) {
    throw new Error(`${packageJsonModulePath} has no version field`);
  }
  const { version } = parsedManifest;
  if (typeof version !== 'string') {
    throw new Error(`${packageJsonModulePath} version field is not a string`);
  }
  return version;
};

const isAtLeastMinimumVersion = (
  version: string,
  minimumMajor: number,
  minimumMinor: number,
  minimumPatch: number,
): boolean => {
  const [major, minor, patch] = version.split('.').map((part) => {
    return Number.parseInt(part, 10);
  });
  if (major !== minimumMajor) {
    return major > minimumMajor;
  }
  if (minor !== minimumMinor) {
    return minor > minimumMinor;
  }
  return patch >= minimumPatch;
};

const isRecordOfUnknown = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null && !Array.isArray(value);

const readHandlebarsLockfileEntries = (): LockfilePackageEntry[] => {
  const packageLockPath = path.join(__dirname, '../package-lock.json');
  const parsedPackageLock: unknown = JSON.parse(
    fs.readFileSync(packageLockPath, 'utf8'),
  );
  if (!isRecordOfUnknown(parsedPackageLock)) {
    throw new Error('package-lock.json did not parse to an object');
  }
  const packages = parsedPackageLock.packages;
  if (!isRecordOfUnknown(packages)) {
    throw new Error('package-lock.json is missing a "packages" object');
  }
  return Object.entries(packages)
    .filter(([packagePath]) => packagePath.endsWith('node_modules/handlebars'))
    .map(([packagePath, packageEntry]) => {
      if (!isRecordOfUnknown(packageEntry)) {
        throw new Error(`package-lock.json entry "${packagePath}" is invalid`);
      }
      const version = packageEntry.version;
      if (typeof version !== 'string') {
        throw new Error(
          `package-lock.json entry "${packagePath}" has no string version`,
        );
      }
      return { path: packagePath, version };
    });
};

describe('handlebars dependency version', () => {
  test.each([
    {
      label:
        'every installed handlebars copy is >= 4.7.10 fixing GHSA-8r5x-fm3f-whwj and GHSA-p8wg-vrv2-v86f',
      minimumMajor: 4,
      minimumMinor: 7,
      minimumPatch: 10,
    },
  ])('$label', ({ minimumMajor, minimumMinor, minimumPatch }) => {
    const lockfileEntries = readHandlebarsLockfileEntries();

    if (lockfileEntries.length === 0) {
      expect(lockfileEntries).toHaveLength(0);
      return;
    }
    for (const lockfileEntry of lockfileEntries) {
      expect(
        isAtLeastMinimumVersion(
          lockfileEntry.version,
          minimumMajor,
          minimumMinor,
          minimumPatch,
        ),
      ).toBe(true);
    }
  });
});

describe('undici dependency version', () => {
  test('undici is updated to >= 7.29.1 fixing GHSA-w293-vg96-wgc3', () => {
    const installedUndiciVersion = readInstalledPackageVersion(
      'undici/package.json',
    );

    expect(isAtLeastMinimumVersion(installedUndiciVersion, 7, 29, 1)).toBe(
      true,
    );
  });
});
