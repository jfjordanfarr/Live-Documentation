/** Exercise dense, overlapping connections on real files. The October package plan is a stress case, not the public estate. */
import type { Page } from "@playwright/test";

export const plan = `# Package layout study

## Metadata
- Layer: 3

## Authored
### Purpose
A mixture of scanned packages and proposed releases for testing crowded maps.

## Declared

### Things

#### \`REPOSITORY\`
- Kind: repository
- Holds: \`engine\`, \`generator\`, \`explorer\`, \`live-documentation\`, \`action\`, \`vscode-panel\`, \`scripts\`, \`tests\`, \`programs\`, \`fixtures\`

#### \`GITHUB\`
- Kind: cloud
- Holds: \`publish-workflow\`, \`ci-workflow\`, \`pages-workflow\`, \`pages\`

#### \`engine\`
- Kind: library
- From: \`packages/engine\`

#### \`generator\`
- Kind: library
- From: \`packages/generator\`

#### \`explorer\`
- Kind: web
- From: \`packages/explorer\`

#### \`live-documentation\`
- Kind: package

#### \`action\`
- Kind: action

#### \`vscode-panel\`
- Kind: extension

#### \`scripts\`
- Kind: program
- From: \`scripts\`

#### \`tests\`
- Kind: tests
- From: \`tests\`

#### \`programs\`
- Kind: samples
- From: \`tests/integration/programs\`

#### \`fixtures\`
- Kind: samples
- From: \`tests/integration/fixtures\`

#### \`publish-workflow\`
- Kind: workflow

#### \`ci-workflow\`
- Kind: workflow

#### \`pages-workflow\`
- Kind: workflow

#### \`pages\`
- Kind: site
- Serves: \`https://jfjordanfarr.github.io/Live-Documentation/\` (address)

#### \`registry\`
- Kind: registry
- Serves: \`https://registry.npmjs.org/live-documentation\` (address)

### Connections
- \`live-documentation\` to \`engine\` over \`import\`
- \`live-documentation\` to \`generator\` over \`import\`
- \`live-documentation\` to \`explorer\` over \`import\`
- \`action\` to \`live-documentation\` over \`npx live-documentation\`
- \`vscode-panel\` to \`live-documentation\` over \`bundled\`
- \`publish-workflow\` to \`registry.https://registry.npmjs.org/live-documentation\` over \`npm publish\`
- \`ci-workflow\` to \`scripts\` over \`npm run ci-check\`
- \`pages-workflow\` to \`action\` over \`uses\`
- \`pages-workflow\` to \`pages\` over \`actions/deploy-pages\`

## Legend
- \`repository\` as grey
- \`registry\` as cloud
- \`workflow\` as cube
- \`action\` as cube
- \`package\` as tile
- \`extension\` as tile
- \`site\` as sheet
- \`tests\` as sheet
- \`samples\` as sheet

## Layout
- \`registry\` at 2, 2
- \`publish-workflow\` at 8, 2
- \`ci-workflow\` at 12, 2
- \`pages-workflow\` at 16, 2
- \`pages\` at 20, 2
- \`vscode-panel\` at 3, 9
- \`live-documentation\` at 10, 9
- \`action\` at 17, 9
- \`engine\` at 3, 16
- \`generator\` at 7, 16
- \`explorer\` at 11, 16
- \`scripts\` at 15, 16
- \`tests\` at 19, 16
- \`programs\` at 23, 16
- \`fixtures\` at 27, 16
`;

/** Keep the same scan and switch the authored board for this page only. */
export async function usePackageBoard(page: Page): Promise<void> {
  await page.route("**/explorer-data.json", async route => {
    const response = await route.fetch();
    const data = await response.json() as { board: { text: string } };
    data.board.text = plan;
    await route.fulfill({ response, json: data });
  });
}
