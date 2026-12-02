import { pathToFileURL } from 'node:url';

const environmentName = 'editor-marketplace-production';

export function assertReleaseGate(environment, deployments, rules) {
  const reviewers = environment?.protection_rules;
  if (environment?.name !== environmentName || !Array.isArray(reviewers) ||
      !reviewers.some(rule => rule?.type === 'required_reviewers' &&
        rule.prevent_self_review === true && Array.isArray(rule.reviewers) &&
        rule.reviewers.length > 0)) {
    throw new Error('Configure production required reviewers and prevent self-review.');
  }

  const policy = environment.deployment_branch_policy;
  const refs = deployments?.branch_policies;
  if (policy?.custom_branch_policies !== true || policy.protected_branches !== false ||
      deployments.total_count !== 1 || !Array.isArray(refs) || refs.length !== 1 ||
      refs[0]?.name !== 'main' || refs[0]?.type !== 'branch') {
    throw new Error('Restrict the production environment to the main branch only.');
  }

  if (!Array.isArray(rules) ||
      !rules.some(rule => rule?.type === 'pull_request' &&
        rule.parameters?.require_code_owner_review === true &&
        Number.isInteger(rule.parameters?.required_approving_review_count) &&
        rule.parameters.required_approving_review_count > 0) ||
      !rules.some(rule => rule?.type === 'non_fast_forward') ||
      !rules.some(rule => rule?.type === 'deletion')) {
    throw new Error('Enable main rules requiring code-owner review and blocking force pushes/deletion.');
  }
}

async function main() {
  const repository = process.env.GITHUB_REPOSITORY;
  if (!/^[a-z0-9_.-]+\/[a-z0-9_.-]+$/i.test(repository ?? '')) {
    throw new Error('GITHUB_REPOSITORY must identify the release repository.');
  }
  const base = 'https://api.github.com/repos/' + repository;
  const gate = '/environments/' + environmentName;
  const get = async path => {
    const response = await fetch(base + path, {
      headers: { Accept: 'application/vnd.github+json', 'X-GitHub-Api-Version': '2026-03-10' },
      signal: AbortSignal.timeout(10000),
      redirect: 'error',
    });
    if (!response.ok) throw new Error('GitHub could not verify the release gate (HTTP ' + response.status + ').');
    return response.json();
  };
  assertReleaseGate(...await Promise.all([
    get(gate), get(gate + '/deployment-branch-policies'), get('/rules/branches/main'),
  ]));
  console.log('Production environment and active main rules verified.');
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  main().catch(error => {
    console.error('Marketplace release blocked: ' + error.message);
    process.exitCode = 1;
  });
}
