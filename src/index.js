const core = require('@actions/core');
const github = require('@actions/github');
const { execSync } = require('child_process');
const fs = require('fs');
const path = require('path');

async function run() {
  try {
    const token = core.getInput('token') || process.env.GITHUB_TOKEN;
    const commitSha = core.getInput('commit-sha');
    const nreleaseversion = core.getInput('nrelease-version');
    const octokit = github.getOctokit(token);

    core.debug(`Inputs: token=${token ? '***' : 'undefined'}, commitSha=${commitSha}`);

    // Find the latest prerelease tag for the commit
    const tagsContainingCommit = execSync(`git tag --contains ${commitSha}`).toString().split('\n').map(t => t.trim()).filter(Boolean);
    core.debug(`Tags containing commit ${commitSha}: ${tagsContainingCommit.join(', ')}`);
    const prereleaseTag = tagsContainingCommit.find(tag => /-rc\.\d+$/.test(tag));
    if (!prereleaseTag) {
      core.setFailed('No prerelease tag found for the given commit.');
      return;
    }
    core.info(`Found prerelease tag: ${prereleaseTag}`);

    // --- DOWNLOAD ASSETS FROM PRERELEASE ---
    core.debug(`Fetching release by tag: ${prereleaseTag}`);
    const prerelease = await octokit.rest.repos.getReleaseByTag({
      owner: github.context.repo.owner,
      repo: github.context.repo.repo,
      tag: prereleaseTag
    });

    const prereleaseAssets = prerelease.data.assets;
    if (prereleaseAssets.length === 0) {
      core.info('No assets found in the prerelease.');
    } else {
      core.info(`Found ${prereleaseAssets.length} asset(s) in the prerelease.`);
      for (const asset of prereleaseAssets) {
        core.info(`Downloading asset: ${asset.name}`);
        const assetResponse = await octokit.rest.repos.getReleaseAsset({
          owner: github.context.repo.owner,
          repo: github.context.repo.repo,
          asset_id: asset.id,
          headers: { accept: 'application/octet-stream' }
        });
        fs.writeFileSync(asset.name, Buffer.from(assetResponse.data));
        core.info(`Downloaded asset: ${asset.name}`);
      }
    }

    // --- CONTINUE WITH ARTIFACT RENAME, CHANGELOG, AND UPLOAD ---
    const artifactExtension = 'zip'; // Or detect from asset name if needed

    // Find the asset that matches the prereleaseTag
    const assetFilePattern = new RegExp(`^(.*)-${prereleaseTag}\\.${artifactExtension}$`);
    const assetFile = fs.readdirSync(process.cwd()).find(f => assetFilePattern.test(f));
    let artifactPrefix = '';
    let newArtifactName = '';
    if (assetFile) {
      artifactPrefix = assetFile.match(assetFilePattern)[1];
      const oldArtifactName = assetFile;
      // Ensure newArtifactName contains the release version (artifactPrefix-releaseVersion.zip)
      // const releaseVersion = prereleaseTag.replace(/-rc\.\d+$/, '');
      const releaseVersion = nreleaseversion;
      newArtifactName = `${artifactPrefix}-${releaseVersion}.${artifactExtension}`;
      core.debug(`Old artifact name: ${oldArtifactName}, New artifact name: ${newArtifactName}`);
      if (fs.existsSync(oldArtifactName)) {
        fs.renameSync(oldArtifactName, newArtifactName);
        core.info(`Renamed ${oldArtifactName} to ${newArtifactName}`);
      } else {
        core.warning(`Artifact file not found: ${oldArtifactName}`);
      }
    } else {
      core.warning(`No asset file found matching pattern: *-${prereleaseTag}.${artifactExtension}`);
    }

    // Generate changelog
    let previousTag = '';
    try {
      const allTags = execSync('git tag --sort=-creatordate').toString().split('\n').map(t => t.trim()).filter(Boolean);
      core.debug(`All tags: ${allTags.join(', ')}`);
      previousTag = allTags.find(tag => tag !== prereleaseTag) || '';
      if (previousTag) {
        core.info(`Previous tag found: ${previousTag}`);
      } else {
        core.info('No previous tag found, changelog will include all history.');
      }
    } catch (err) {
      core.warning('Could not determine previous tag for changelog.');
      core.debug(err.stack || err.message);
    }

    let changelog = '';
    try {
      if (previousTag) {
        changelog = execSync(`git log ${previousTag}..${commitSha} --pretty=format:"- %s (%an)"`).toString();
      } else {
        changelog = execSync(`git log --pretty=format:"- %s (%an)"`).toString();
      }
      if (!changelog.trim()) {
        changelog = 'No changes since last release.';
      }
      core.info('Changelog generated:\n' + changelog);
      fs.writeFileSync('CHANGELOG.md', changelog);
    } catch (err) {
      changelog = 'Unable to generate changelog.';
      core.warning(changelog);
      core.info(err.stack || err.message);
    }
    // Create GitHub Release
    //const releaseTag = prereleaseTag.replace(/-rc\.\d+$/, '');
    const releaseTag = nreleaseversion;
    core.info(`Creating release with tag: ${releaseTag}, commit: ${commitSha}`);
    const releaseResponse = await octokit.rest.repos.createRelease({
      owner: github.context.repo.owner,
      repo: github.context.repo.repo,
      tag_name: nreleaseversion, // Use the release tag without -rc.x
      name: nreleaseversion,
      body: changelog,
      draft: false,
      prerelease: false,
      make_latest: "true" // must be string!
    });
    //  target_commitish: commitSha,

    core.info(`Release created: ${releaseResponse.data.html_url}`);
    // Upload asset if exists
    if (fs.existsSync(newArtifactName)) {
      core.debug(`Uploading asset: ${newArtifactName}`);
      const uploadResponse = await octokit.rest.repos.uploadReleaseAsset({
        url: releaseResponse.data.upload_url,
        headers: {
          'content-type': 'application/zip',
          'content-length': fs.statSync(newArtifactName).size
        },
        name: path.basename(newArtifactName),
        data: fs.readFileSync(newArtifactName)
      });
      core.info(`Asset uploaded: ${uploadResponse.data.browser_download_url}`);
    } else {
      core.warning(`Asset not found for upload: ${newArtifactName}`);
    }

    // Set outputs
    core.setOutput('artifact-prefix', artifactPrefix);
    core.setOutput('artifact-extension', artifactExtension);
    core.setOutput('release-tag', releaseTag);

  } catch (error) {
    core.setFailed(error.stack || error.message);
  }
}

run();
