import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import { assertNoPackagingHook, assertReleaseGate } from '../scripts/check-release-gate.mjs';

const env = {
  name: 'editor-marketplace-production',
  protection_rules: [{ type: 'required_reviewers', prevent_self_review: true, reviewers: [{type: 'Team'}] }],
  deployment_branch_policy: { custom_branch_policies: true, protected_branches: false },
};
const refs = { total_count: 1, branch_policies: [{ name: 'main', type: 'branch' }] };
const rules = [
  { type: 'pull_request', parameters: { required_approving_review_count: 1, require_code_owner_review: true } },
  { type: 'non_fast_forward' }, { type: 'deletion' },
];

test('accepts the expected production policy', () => assertReleaseGate(env, refs, rules));
test('rejects a missing approval gate or self-approval', () => {
  assert.throws(() => assertReleaseGate(null, refs, rules));
  const changed = structuredClone(env);
  changed.protection_rules[0].prevent_self_review = false;
  assert.throws(() => assertReleaseGate(changed, refs, rules));
});
test('rejects a non-main or additional deployment ref', () => {
  assert.throws(() => assertReleaseGate(env, { ...refs, total_count: 2 }, rules));
  assert.throws(() => assertReleaseGate(env, { ...refs, branch_policies: [{ name: 'main', type: 'tag' }] }, rules));
  assert.throws(() => assertReleaseGate(env, { ...refs, branch_policies: [{ name: '*', type: 'branch' }] }, rules));
});
test('rejects missing or weakened active main rules', () => {
  assert.throws(() => assertReleaseGate(env, refs, []));
  assert.throws(() => assertReleaseGate(env, refs, rules.slice(0, 2)));
  const changed = structuredClone(rules);
  changed[0].parameters.require_code_owner_review = false;
  assert.throws(() => assertReleaseGate(env, refs, changed));
});
test('accepts review requirements split across layered rulesets', () => {
  const rest = rules.slice(1);
  const layered = [
    { type: 'pull_request', parameters: { required_approving_review_count: 0, require_code_owner_review: true } },
    { type: 'pull_request', parameters: { required_approving_review_count: 1, require_code_owner_review: false } },
    ...rest,
  ];
  assertReleaseGate(env, refs, layered);
  assert.throws(() => assertReleaseGate(env, refs, [layered[0], ...rest]));
  assert.throws(() => assertReleaseGate(env, refs, [layered[1], ...rest]));
});
test('rejects a manifest that runs a script while packaging', () => {
  assertNoPackagingHook(JSON.parse(readFileSync(new URL('../package.json', import.meta.url), 'utf8')));
  assertNoPackagingHook({});
  assert.throws(() => assertNoPackagingHook({ scripts: { 'vscode:prepublish': 'node scripts/build-themes.js' } }));
  assert.throws(() => assertNoPackagingHook({ vsce: { signTool: './scripts/build.sh' } }));
  assert.throws(() => assertNoPackagingHook({ vsce: {} }));
  assert.throws(() => assertNoPackagingHook({ scripts: '%hooks%' }));
  assert.throws(() => assertNoPackagingHook({ scripts: null }));
});
