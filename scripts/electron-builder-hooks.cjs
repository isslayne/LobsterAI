'use strict';

const path = require('path');
const { existsSync, mkdirSync, readdirSync, statSync } = require('fs');
const { spawnSync } = require('child_process');
const { ensurePortableGit } = require('./setup-mingit.js');

function hasCommandOnPath(command) {
  const cmd = process.platform === 'win32' ? 'where' : 'which';
  try {
    return spawnSync(cmd, [command], { encoding: 'utf-8', stdio: 'pipe' }).status === 0;
  } catch {
    return false;
  }
}

/**
 * Pre-install npm dependencies for skills that have package.json but no node_modules.
 * This ensures bundled skills have their deps ready at packaging time.
 */
function installSkillDependencies() {
  if (!hasCommandOnPath('npm')) {
    console.log('[electron-builder-hooks] npm not found, skipping skill dependency installation');
    return;
  }

  const skillsDir = path.join(__dirname, '..', 'SKILLs');
  if (!existsSync(skillsDir)) return;

  const entries = readdirSync(skillsDir);
  for (const entry of entries) {
    const skillDir = path.join(skillsDir, entry);
    try {
      if (!statSync(skillDir).isDirectory()) continue;
    } catch {
      continue;
    }
    const pkgJson = path.join(skillDir, 'package.json');
    const nodeModules = path.join(skillDir, 'node_modules');
    if (!existsSync(pkgJson) || existsSync(nodeModules)) continue;

    console.log(`[electron-builder-hooks] Installing dependencies for skill: ${entry}`);
    // On Windows, use shell: true so cmd.exe resolves npm.cmd correctly
    const isWin = process.platform === 'win32';
    const result = spawnSync('npm', ['install', '--production'], {
      cwd: skillDir,
      encoding: 'utf-8',
      stdio: 'inherit',
      timeout: 120000,
      shell: isWin,
    });
    if (result.status !== 0) {
      console.warn(`[electron-builder-hooks] Failed to install deps for ${entry}`);
      if (result.error) {
        console.error(`[electron-builder-hooks]     Error: ${result.error.message}`);
      }
    }
  }
}

function isWindowsTarget(context) {
  return context?.electronPlatformName === 'win32';
}

function isMacTarget(context) {
  return context?.electronPlatformName === 'darwin';
}

function findPackagedBash(appOutDir) {
  const candidates = [
    path.join(appOutDir, 'resources', 'mingit', 'bin', 'bash.exe'),
    path.join(appOutDir, 'resources', 'mingit', 'usr', 'bin', 'bash.exe'),
  ];

  for (const candidate of candidates) {
    if (existsSync(candidate)) {
      return candidate;
    }
  }

  return null;
}

function verifyPackagedPortableGitRuntimeDirs(appOutDir) {
  const requiredDirs = [
    path.join(appOutDir, 'resources', 'mingit', 'dev', 'shm'),
    path.join(appOutDir, 'resources', 'mingit', 'dev', 'mqueue'),
  ];
  const createdDirs = [];

  for (const dir of requiredDirs) {
    if (existsSync(dir)) continue;
    mkdirSync(dir, { recursive: true });
    createdDirs.push(dir);
  }

  const missingDirs = requiredDirs.filter((dir) => !existsSync(dir));
  if (missingDirs.length > 0) {
    throw new Error(
      'Windows package is missing required PortableGit runtime directories. '
      + `Missing: ${missingDirs.join(', ')}`
    );
  }

  if (createdDirs.length > 0) {
    console.log(
      '[electron-builder-hooks] Created missing PortableGit runtime directories: '
      + createdDirs.join(', ')
    );
  }

  console.log(
    '[electron-builder-hooks] Verified PortableGit runtime directories: '
    + requiredDirs.join(', ')
  );
}

function applyMacIconFix(appPath) {
  console.log('[electron-builder-hooks] Applying macOS icon fix for Apple Silicon compatibility...');

  const infoPlistPath = path.join(appPath, 'Contents', 'Info.plist');
  const resourcesPath = path.join(appPath, 'Contents', 'Resources');
  const iconPath = path.join(resourcesPath, 'icon.icns');

  if (!existsSync(infoPlistPath)) {
    console.warn(`[electron-builder-hooks] Info.plist not found at ${infoPlistPath}`);
    return;
  }

  if (!existsSync(iconPath)) {
    console.warn(`[electron-builder-hooks] icon.icns not found at ${iconPath}`);
    return;
  }

  // Check if CFBundleIconName already exists
  const checkResult = spawnSync('plutil', [
    '-extract', 'CFBundleIconName', 'raw', infoPlistPath
  ], { encoding: 'utf-8' });

  if (checkResult.status !== 0) {
    // CFBundleIconName doesn't exist, add it
    console.log('[electron-builder-hooks] Adding CFBundleIconName to Info.plist...');
    const addResult = spawnSync('plutil', [
      '-insert', 'CFBundleIconName', '-string', 'icon', infoPlistPath
    ], { encoding: 'utf-8' });

    if (addResult.status === 0) {
      console.log('[electron-builder-hooks] ✓ CFBundleIconName added successfully');
    } else {
      console.warn('[electron-builder-hooks] Failed to add CFBundleIconName:', addResult.stderr);
    }
  } else {
    console.log('[electron-builder-hooks] ✓ CFBundleIconName already present');
  }

  // Clear extended attributes
  spawnSync('xattr', ['-cr', appPath], { encoding: 'utf-8' });

  // Touch the app to update modification time
  spawnSync('touch', [appPath], { encoding: 'utf-8' });
  spawnSync('touch', [resourcesPath], { encoding: 'utf-8' });

  console.log('[electron-builder-hooks] ✓ macOS icon fix applied');
}

async function beforePack(context) {
  // Install skill dependencies before packing
  installSkillDependencies();

  if (!isWindowsTarget(context)) {
    return;
  }

  console.log('[electron-builder-hooks] Windows target detected, ensuring PortableGit is prepared...');
  await ensurePortableGit({ required: true });
}

async function afterPack(context) {
  if (isWindowsTarget(context)) {
    const bashPath = findPackagedBash(context.appOutDir);
    if (!bashPath) {
      throw new Error(
        'Windows package is missing bundled PortableGit bash.exe. '
        + 'Expected one of: '
        + `${path.join(context.appOutDir, 'resources', 'mingit', 'bin', 'bash.exe')} or `
        + `${path.join(context.appOutDir, 'resources', 'mingit', 'usr', 'bin', 'bash.exe')}`
      );
    }

    console.log(`[electron-builder-hooks] Verified bundled PortableGit: ${bashPath}`);
    verifyPackagedPortableGitRuntimeDirs(context.appOutDir);
  }

  if (isMacTarget(context)) {
    const appName = context.packager.appInfo.productFilename;
    const appPath = path.join(context.appOutDir, `${appName}.app`);

    if (existsSync(appPath)) {
      applyMacIconFix(appPath);
    } else {
      console.warn(`[electron-builder-hooks] App not found at ${appPath}, skipping icon fix`);
    }
  }
}

module.exports = {
  beforePack,
  afterPack,
};
