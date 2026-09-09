# Contributing

## Principles

- preserve semantic parity with `kotlin-drmanhattan`
- keep the public API small and explicit
- avoid coupling the core package to browser-only or vendor-only SDKs
- prefer value objects and small interfaces over framework assumptions

## Suggested flow

1. Keep changes focused on one behavior area.
2. Add or update tests for the public contract.
3. Update `README.md` when the public API changes.
4. Record release-facing changes in `CHANGELOG.md`.
