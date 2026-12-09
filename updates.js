const repository = 'https://github.com/js503/snipd';
const latestRelease = 'https://api.github.com/repos/js503/snipd/releases/latest';

function versionParts(version) {
  return /^v?(\d+)\.(\d+)\.(\d+)$/.exec(version)?.slice(1).map(Number);
}

async function checkForUpdate(fetch, current, platform, arch) {
  const response = await fetch(latestRelease, {
    headers: { Accept: 'application/vnd.github+json' },
    signal: AbortSignal.timeout(10000)
  });
  if (!response.ok) throw new Error('GitHub is unavailable. Try again later.');
  const release = await response.json();
  const available = versionParts(release.tag_name);
  const installed = versionParts(current);
  if (!available || !installed || release.draft || release.prerelease) {
    throw new Error('GitHub did not return a stable snipd release.');
  }
  const firstDifference = available.findIndex((part, i) => part !== installed[i]);
  const version = available.join('.');
  if (firstDifference < 0 || available[firstDifference] < installed[firstDifference]) {
    return { current, version, update: false };
  }
  const suffix = platform === 'win32' && arch === 'x64' ? 'windows-x64-setup.exe'
    : platform === 'darwin' && ['arm64', 'x64'].includes(arch) ? `macos-${arch}.dmg` : undefined;
  const filename = suffix && `snipd-${version}-${suffix}`;
  const base = `${repository}/releases`;
  const download = filename && `${base}/download/v${version}/${filename}`;
  const hasInstaller = Array.isArray(release.assets) && release.assets.some(asset =>
    asset.name === filename && asset.state === 'uploaded' && asset.browser_download_url === download);
  return {
    current, version, update: true,
    url: hasInstaller ? download : `${base}/tag/v${version}`,
    hasInstaller
  };
}

module.exports = { checkForUpdate };
