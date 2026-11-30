import assert from 'node:assert/strict';
import test from 'node:test';
import { assertReleaseGate } from '../scripts/check-release-gate.mjs';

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
