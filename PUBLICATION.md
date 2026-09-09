# Publication Guide

## Current State

`@animalab-netizen/typescript-drmanhattan` is structured as a standalone npm package.

Current coordinates:

- package: `@animalab-netizen/typescript-drmanhattan`
- version: `0.1.2`
- npm owner target: `animalab-netizen`
- repository: `github.com/animalab-netizen/typescript-drmanhattan`

## Distribution Model

The package is intended for:

- direct npm distribution as the public TypeScript DrManhattan runtime
- consumption by validation projects such as `typescript-drmanhattan-consumer`
- installation without any private registry or company-specific domain

## Installation

```bash
npm install @animalab-netizen/typescript-drmanhattan
```

## Release Checklist

### GitHub Release Gate

1. Run `npm run build`
2. Run `npm test`
3. Confirm CI is green in `.github/workflows/ci.yml`
4. Update `CHANGELOG.md`
5. Confirm version in `package.json`
6. Commit release metadata
7. Create and push tag `v0.1.2`

### Public Package Gate

1. Confirm npm authentication for owner `animalab-netizen`
2. Confirm the package name remains `@animalab-netizen/typescript-drmanhattan`
3. Publish with `npm publish --access public`
4. Verify the package page on npm
5. Validate installation from a clean consumer with `npm install @animalab-netizen/typescript-drmanhattan`
6. Publish release notes with install and usage examples

## Packaging Notes

- the package ships from `dist/`
- generated types are emitted with the JS bundle
- the runtime has no third-party production dependencies
- `publishConfig.access` is set to `public`
