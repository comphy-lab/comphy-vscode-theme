# Marketplace release controls

Merge the reviewed release commit to `main` and put the matching `vMAJOR.MINOR.PATCH` tag on that commit. Dispatch **Publish Extension** with that tag from `main` while that release commit is still its tip. The workflow verifies the exact commit and package version, rejects extension-host entry points, and defaults to a packaging-only run. A GitHub Release or tag push does not publish to a marketplace. A real publish requires setting `dry_run` to false and independent environment approval.

## Repository-owner setup before merging

- Set an active branch ruleset for `main`: require pull requests with at least one approving review and code-owner review, and block force pushes and deletion. Limit bypass and review release-related repository roles.
- Restrict creation, modification and deletion of `v*` tags to authorized release managers; keep release tags immutable after creation.
- Create the `editor-marketplace-production` environment. Allow only the `main` branch, no tags, require a designated independent reviewer and disable self-review and administrator bypass wherever available.
- Provision narrowly scoped `VSCE_RELEASE_TOKEN` and `OVSX_RELEASE_TOKEN` **only** as environment secrets. Revoke the old publisher credentials and remove their repository/organisation secret grants before relying on the new boundary. Do not add replacements at repository or organisation scope. Confirm the existing publisher and namespace are active.

A workflow file does not configure the repository or environment policies. Verify them before enabling publication. If a gate is unavailable, stop rather than dispatching from another ref or publishing locally.

Real dispatches run a token-free policy check before the production job is scheduled; packaging dry runs do not depend on release settings. That check confirms the exact environment branch policy, a non-self approval rule, and active rules on main, and refuses a `package.json` that defines a `vscode:prepublish` script or a `vsce` options key, either of which lets `vsce` run repository code while packaging. The workflow also packages with `--no-dependencies --no-yarn`, so on a real dispatch, where that manifest check has passed, `vsce` never starts npm or yarn in the checkout. A packaging dry run skips the check, so a `vscode:prepublish` script would still run there, in a job that is given no publishing secrets. The check cannot attest credential scope, release-tag restrictions, or who may bypass the rules: the unauthenticated rules read does not return a ruleset's bypass list, and administrator bypass is not visible either. The repository owner must verify those separately. Run the policy unit tests with `node --test test/release-gate.test.mjs`.
