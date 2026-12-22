# Building snipd on macOS

Run `npm ci` from the repository root first. Local builds use Apple Development signing. They are intended for testing on your Mac and are not notarized. The GitHub installer workflow uses ad hoc signing.

For local Mac upgrades, use the same Apple Development identity and keep the bundle identifier unchanged. Check available identities with `security find-identity -v -p codesigning`. If there is more than one, select the same certificate on each build with `npm run dist -- --config.mac.identity=YOUR_CERTIFICATE_SHA1`. The local build requires a signing identity. Switching from an ad hoc build may require granting Screen Recording once more. Installing a GitHub build over the local copy changes its identity.

Before replacing a certificate-signed installation, run `bash scripts/verify-mac-upgrade.sh /Applications/snipd.app /path/to/new/snipd.app` to check that both builds satisfy each other’s signing requirements. The first migration from ad hoc signing will not pass this check.

If macOS signing fails with “resource fork, Finder information, or similar detritus not allowed”, build in a fresh local directory outside synced folders.

```sh
out=$(mktemp -d /private/tmp/snipd.XXXXXX)
npm run dist -- --config.directories.output="$out"
open "$out"
```
