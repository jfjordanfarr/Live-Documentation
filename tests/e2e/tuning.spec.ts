import { expect, test } from "@playwright/test";

import { closeTuning, expectShownInKey, keyPanel, openTuning, tuningControl } from "./shell-nav";

/**
 * The Tuning block at the size the remediation checklist names, 1280×800: every control explains itself on hover and to
 * a screen reader, with no sentence drawn on screen.
 */
test.use({ viewport: { width: 1280, height: 800 } });

const generator = "packages/generator/src/generator.ts";

test("every tuning control explains what changing it does, as its tooltip and its description", async ({ page }) => {
  await page.goto(`/?view=local&node=${generator}`);
  await page.locator(".local-placed").waitFor();
  await openTuning(page);
  // Every lever of the Tuning sheet, and the palette, which stands in the key's Appearance since the page has one frame.
  const controls = page.locator(".tuning-content input[type=range], .tuning-content select, #frame-key-appearance select");
  // Card Text, Slot Lines, Text Resistance, Name Growth and Control Resistance joined the 2D layout group on 2026-11-05
  // (the card composition comparison and its ladder); Group Wrappers and then Shell Depth joined the 3D layout group the
  // same day. Zoom Looks joined the 2D layout group on 2026-11-10 (the trial of three looks beside the card ladder), and
  // Opened Directory on 2026-11-12 (the trial of an opened directory in flow order beside the grid), and Width Cost on
  // 2026-11-13 (beside Height Cost, so that the price can choose how an opened directory stands), and Closed Directory
  // the same day (the trial of three looks for a closed directory beside the box), and Zoomed Out Fully the same day
  // (the trial of the overview look drawn as files only). Skin's Shape and Cells' Colour joined it on 2026-11-15 (the
  // skin with cells as a closed directory's default look, in three shapes and two colourings), and Descriptions Zoomed
  // Out the same day (a description's first line kept in the connections look, in three forms beside hidden). Return
  // Cost joined it on 2026-11-16 (the continuing search's price of a reference read backward through a cycle). Palette
  // joined on 2026-11-17 in a group of its own, Colour (the proposed palette of meanings beside today's), and Marbles
  // beside it the same day (the trial of a file drawn as glass of its kind, veined by what it offers and uses). Hidden
  // Files joined the 2D layout group the same day (the trial of cells in place of a drawn directory's "+2 files"), and Beyond
  // the Hops the 3D layout group on 2026-11-18 (the trial of the next step past the hops beside everything), and
  // Arrival the 2D layout group on 2026-11-19 (how the camera meets a new subject), and Framing beside it the same night (the camera that follows the pins). Frame joined the same day in a group
  // of its own, Page (the trial of a page without its sidebar beside today's). Step joined the 2D layout group on
  // 2026-11-21 (what the camera frames after a step, a trial beside the least pan), and Cut Counted beside it the same day.
  // Wire Answers and Direction Marks joined the 2D wires group the same day (a wire that says who uses what, and its way),
  // and Arrival Waits the 2D layout group that evening (a pull-back that waits while the subject's card is pointed at).
  // Scan Growth and Scan Pace joined the 3D layout group on 2026-11-22 (the trial of a map that fills as a scan would);
  // this case was not run to its end that day, and stood at 77 until the suite's whole run found it. Way Down joined
  // the 2D layout group the same day (what a way down from the World Map brings to the Local Map, a trial); its
  // builder did not run this case, and root found the count at the merge. Arrival Rest joined the 2D layout group the
  // same day (the least time an arrival stays at reading size), found by the sweep that brought the suite to the
  // arrival that ships.
  // Drag joined the 3D forces the same day (the trial of what is tied to a dragged sphere swinging after it).
  // Mirror Turn joined the 2D layout group the same day (how the picture moves when the mirror button is pressed, a trial).
  // Unconnected joined it on 2026-11-23 (what a whole file's card does with the rows nothing connects to, a trial).
  // Drag left the 3D forces the same day: the owner chose Swings, which every drag now does.
  // Flow Ancestors (2D layout) and Structure Lines (3D appearance) joined on 2026-11-24 for the Flow & Directory trial.
  // Wire Routing left on 2026-11-25 when curved 3D bundling was removed in favour of straight wires and occlusion.
  // Backing Marks joined the 2D layout group on 2026-11-27 (the owner's chosen marks of a card's backing, and Rings, a trial).
  // Move Clock joined the 2D layout group under Move on 2026-11-30 (whether a move keeps its time or its pictures, a
  // trial put to the owner and not yet answered), and Least Gain the same evening (the least share of the picture's price
  // the continuing search must gain to move it), beside Order Starts renamed Starts Before The Picture, which the count
  // already held since 2026-10-07; eight starts and a least gain of 0.1 became the owner's defaults that night. Neither
  // builder ran this case, and the gate's whole run found the count at 88.
  // Structure Members joined the 3D spacing on 2026-12-02 (where an open hub's members stand: around, a hand or a plate, a trial).
  // Unread Files joined the 2D layout group on 2026-12-03 (how a card of a file no reader read says so: the words, or
  // the card faded with a sign, a trial that goes when the owner chooses; Faded gave way to Receding and Gathered the same
  // afternoon, in the one control). It left that evening, when the owner chose the receding card as the one look.
  // Pin That Many Use and Scan Root's Files joined the 2D layout group the same evening; Scan Root's Files left on
  // 2026-12-04, when the owner chose the scan root's line at the picture's head as the one form, and Pin That Many Use on 2026-12-22.
  // While Moving joined the 3D appearance the same day (the 3D drawing buffer drawn smaller while slow, a trial).
  // On 2026-12-06 20 settled logical-branching controls (Bucket A) were retired, leaving 71 controls, and Membrane Frost
  // joined 3D Layout -> Appearance so veiled-membrane frostedness can be tuned independently (72 controls).
  // Flow Polarity joined 3D Layout -> Forces on 2026-12-07 to compare Hyphae, Gentle, Outward, and Off polarity regimes (73 controls).
  // Chamber joined 3D Layout -> Appearance on 2026-12-07 to toggle the settled World-Primitive Terrarium enclosure (74 controls).
  // Door Pull joined 3D Layout -> Forces on 2026-12-07 to tune exterior doorway outward tug live (75 controls).
  // Text Resistance, Name Growth, and Control Resistance left 2D Layout on 2026-12-11 when Pure-GPU Monotonic 2D Zoom
  // retired discrete CSS zoom-look breakpoints (72 controls).
  // Structure Lines left 3D Layout -> Appearance on 2026-12-15 when the unified Show Connections toolbar toggle replaced it (71 controls).
  // Frame left on 2026-12-16 with the sidebar it chose against, when the page became one frame (70 controls); the
  // palette moved from Tuning to the key's Appearance the same day and is counted there.
  // On 2026-12-24 came Twins, Shared Roads, Wire Width, Through Other Folders and Staying Put (69), and on
  // 2026-12-31 how finely the one scene is drawn, in the key's Appearance (70); that one left on 2027-01-01
  // for the key's own Graphics, where it is one of eight (69).
  await expect(controls).toHaveCount(69);
  // Palette display label renamed from "Today" to "Legacy" while keeping value="today" backwards-compatible.
  await expect(page.locator('#tuning-palette option[value="today"]')).toHaveText("Legacy");
  const facts = await controls.evaluateAll(elements => elements.map(element => {
    const describedBy = element.getAttribute("aria-describedby") ?? "";
    const description = document.getElementById(describedBy);
    const label = element.closest("label");
    return {
      id: element.id,
      title: element.getAttribute("title") ?? "",
      labelTitle: label?.getAttribute("title") ?? "",
      description: description?.textContent ?? null,
      descriptionInsideLabel: description !== null && label !== null && label.contains(description),
      descriptionBox: description ? description.getBoundingClientRect().width * description.getBoundingClientRect().height : null
    };
  }));
  for (const fact of facts) {
    expect(fact.title, fact.id).not.toBe("");
    expect(fact.description, fact.id).toBe(fact.title);
    expect(fact.labelTitle, fact.id).toBe(fact.title);
    // Outside the label, so the sentence describes the control without joining its name; drawn nowhere.
    expect(fact.descriptionInsideLabel, fact.id).toBe(false);
    expect(fact.descriptionBox, fact.id).toBeLessThanOrEqual(1);
  }
  // The accessibility tree agrees: a control's name is its label, its description the sentence. In 2D the 2D group is open.
  const sentence = (id: string): string => facts.find(fact => fact.id === id)!.title;
  await expect(page.getByRole("slider", { name: /^Column Gap/ })).toHaveAccessibleDescription(sentence("tuning-column-gap"));
  await expect(page.getByRole("slider", { name: /^Column Gap/ })).toHaveAccessibleName(/^Column Gap\b/);
  await expect(page.getByRole("combobox", { name: /^Symbol Order/ })).toHaveAccessibleDescription(sentence("tuning-symbol-order"));
});

/** The 3D layout's four groups, each named by one word, with the levers in the order a person reaches for them; Discovery since 2026-10-31. */
const SPATIAL_GROUPS = {
  Discovery: ["tuning-force-shell-depth", "tuning-force-reveal-frames"],
  Forces: ["tuning-force-charge", "tuning-force-link-strength", "tuning-force-door-pull", "tuning-force-gravity", "tuning-force-component-separation", "tuning-force-tether", "tuning-force-settle-hold", "tuning-force-cited-by-pull",
    "tuning-force-charge-range", "tuning-force-update-energy", "tuning-force-approximation"],
  Spacing: ["tuning-force-link-gap", "tuning-force-coupling", "tuning-force-collision-gap"],
  Appearance: ["tuning-force-node-size", "tuning-force-symbol-scale", "tuning-force-link-width", "tuning-force-node-zoom-resistance",
    "tuning-force-name-at", "tuning-force-wire-zoom-resistance", "tuning-force-veil-frost"]
};

test("the 3D levers stand in discovery, forces, spacing and appearance, and a lever still moves its readout", async ({ page }) => {
  await page.goto("/samples/estate/?view=local&mode=3d&node=Portal/Services/GatewayClient.cs");
  await expect(page.locator("#graph-svg")).toHaveAttribute("aria-busy", "false", { timeout: 25000 });
  await openTuning(page);
  const spatial = page.locator('details[data-tuning-perspective="3d"]').filter({ has: page.locator(":scope > summary", { hasText: "3D Layout" }) });
  await expect(spatial).toHaveAttribute("open", "");
  const groups = spatial.locator(":scope > details.tuning-subsection");
  await expect(groups.locator(":scope > summary")).toHaveText(Object.keys(SPATIAL_GROUPS));
  for (const [name, ids] of Object.entries(SPATIAL_GROUPS)) {
    const group = groups.filter({ has: page.locator(":scope > summary", { hasText: name }) });
    await expect(group).toHaveAttribute("open", "");
    expect(await group.locator("input[type=range]").evaluateAll(inputs => inputs.map(input => input.id)), name).toEqual(ids);
  }
  // Every 3D lever is in one of the four groups, and none is left beside them.
  await expect(spatial.locator("input[type=range]")).toHaveCount(Object.values(SPATIAL_GROUPS).flat().length);
  await expect(spatial.locator(":scope > label")).toHaveCount(0);

  const gravity = page.getByRole("slider", { name: /^Gravity/ });
  await expect(gravity).toBeVisible();
  await expect(gravity).toHaveAccessibleDescription(/drawn to the centre/);
  await gravity.focus();
  await page.keyboard.press("ArrowRight");
  await expect(gravity).toHaveValue("0.02");
  await expect(page.locator("#tuning-force-gravity-value")).toHaveText("0.02");
});

/**
 * The marble's code is compiled into the 3D map's shaders only while marbles are drawn (2026-11-17), so that the choice
 * off costs a frame nothing; each choice then builds the spheres' programs again. Both must compile, and the picture
 * must change with the choice: a program that does not compile is said on the page's console and draws nothing.
 */
test("marbles on and off each compile, and the 3D picture changes with the choice", async ({ page }) => {
  const said: string[] = [];
  page.on("pageerror", error => said.push(String(error)));
  page.on("console", message => { if (message.type() === "error" || /shader|program/i.test(message.text())) said.push(message.text().slice(0, 300)); });
  await page.goto("/samples/estate/?view=local&mode=3d&node=Portal/Services/GatewayClient.cs");
  await expect(page.locator("#graph-svg")).toHaveAttribute("aria-busy", "false", { timeout: 25000 });
  const marbles = page.locator("#tuning-marbles");
  // Each choice is made in the sheet and the sheet closed again: it stands over the picture the case compares.
  const choose = async (value: "on" | "off"): Promise<void> => {
    await (await tuningControl(page, "#tuning-marbles")).selectOption(value);
    await closeTuning(page);
  };
  // Off is the default again since 2026-11-19 (on was on 2026-11-18 and 19), so the picture opens plain and the case
  // turns the marbles on and off again.
  await expect(marbles).toHaveValue("off");
  // The pointer parked off the picture, and a moment for the frame the choice asks for.
  const drawn = async (): Promise<Buffer> => { await page.mouse.move(640, 30); await page.waitForTimeout(800); return page.locator("#graph-svg canvas").first().screenshot(); };
  const plain = await drawn();
  await choose("on");
  const marbled = await drawn();
  expect(marbled.equals(plain), "the spheres are drawn as marbles").toBe(false);
  await choose("off");
  const plainAgain = await drawn();
  expect(plainAgain.equals(marbled), "and as plain spheres again").toBe(false);
  expect(said, "neither choice's programs fail to compile").toEqual([]);
});

test("the key with its legend stands before Tuning, and Export reads at the sheet's type size", async ({ page }) => {
  await page.goto(`/?view=local&node=${generator}`);
  await page.locator(".local-placed").waitFor();
  await expectShownInKey(page, page.locator("#local-legend"));
  const order = await keyPanel(page).evaluate(panel =>
    panel.compareDocumentPosition(document.getElementById("frame-sheet")!) & Node.DOCUMENT_POSITION_FOLLOWING);
  expect(order, "Tuning follows the key").toBeTruthy();
  await openTuning(page);
  const exportButton = page.getByRole("button", { name: "Export layout settings", exact: true });
  await exportButton.scrollIntoViewIfNeeded();
  await expect(exportButton).toBeVisible();
  const sizes = await page.evaluate(() => ({
    label: getComputedStyle(document.querySelector(".tuning-slider span")!).fontSize,
    select: getComputedStyle(document.querySelector(".tuning-slider select")!).fontSize,
    exportButton: getComputedStyle(document.getElementById("export-layout-settings")!).fontSize
  }));
  expect(sizes.exportButton).toBe(sizes.label);
  expect(sizes.select).toBe(sizes.label);
});
