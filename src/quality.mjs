import { execFile } from 'node:child_process';
import { promisify } from 'node:util';

const exec = promisify(execFile);
async function runGit(...args) {
  const { stdout } = await exec('git', ['--no-optional-locks', ...args], { shell: false });
  return stdout.trim();
}

export async function qualityGate({ git = runGit, fetch = globalThis.fetch, env = process.env } = {}) {
  let revision = null;
  const held = (status, detail) => ({ passed: false, status, detail, revision });
  try {
    const head = await git('rev-parse', '--verify', '--quiet', 'HEAD^{commit}');
    if (!/^(?:[a-f0-9]{40}|[a-f0-9]{64})$/.test(head)) {
      return held('unavailable', 'Git did not return a full commit ID.');
    }
    revision = head;
    if (await git('status', '--porcelain', '--untracked-files=normal')) {
      return held('dirty', 'The working tree has uncommitted changes.');
    }
  } catch (error) {
    if (!revision && error?.code === 1) return held('no-commit', 'HEAD does not resolve to a commit.');
    return held('unavailable', 'Could not verify Git state.');
  }

  const project = env.SONAR_PROJECT_KEY?.trim();
  const token = env.SONAR_TOKEN?.trim();
  if (!project || !token) return held('unconfigured', 'SonarCloud project key or token is missing.');

  async function query(path, params) {
    const response = await fetch(`https://sonarcloud.io/api/${path}?${new URLSearchParams(params)}`, {
      headers: { Authorization: `Bearer ${token}` },
      redirect: 'error',
      signal: AbortSignal.timeout(8000),
    });
    if (!response.ok) throw new Error('SonarCloud request failed');
    return response.json();
  }

  try {
    const { analyses } = await query('project_analyses/search', { project, branch: 'main', ps: 1 });
    if (!Array.isArray(analyses)) return held('unavailable', 'Invalid SonarCloud analysis response.');
    if (!analyses.length) return held('stale', 'No main branch analysis found.');
    const latest = analyses[0];
    if (latest.revision !== revision) return held('stale', 'Latest main analysis does not verify HEAD.');
    if (typeof latest.key !== 'string' || !latest.key.trim()) {
      return held('unavailable', 'Missing SonarCloud analysis ID.');
    }
    const { projectStatus } = await query('qualitygates/project_status', { analysisId: latest.key });
    if (projectStatus?.status === 'OK') {
      return { passed: true, status: 'passed', detail: 'SonarCloud quality gate passed for HEAD.', revision };
    }
    if (['ERROR', 'WARN'].includes(projectStatus?.status)) {
      return held('failed', 'SonarCloud quality gate did not pass for HEAD.');
    }
    return held('unavailable', 'No definitive SonarCloud gate result for HEAD.');
  } catch {
    return held('unavailable', 'Could not retrieve SonarCloud results.');
  }
}
