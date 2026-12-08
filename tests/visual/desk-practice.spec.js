import { test, expect } from "@playwright/test";

async function signIn(page) {
  await page.goto("/admin");
  await expect(page.getByRole("button", { name: "Practice a change" })).toBeHidden();
  await expect(page.getByRole("button", { name: "Practice adding a program" })).toBeHidden();
  await page.locator("#login-pass").fill("localdevpassword");
  await page.getByRole("button", { name: "Sign in", exact: true }).click();
  await expect(page.getByRole("button", { name: "Practice a change" })).toBeVisible();
}

for (const firstChoice of ["one", "all"]) test(`practice can start with ${firstChoice === "one" ? "one date" : "every week"}, undo, and try the other`, async ({ page }, testInfo) => {
  await signIn(page);
  const writes = [];
  const errors = [];
  page.on("request", (request) => {
    if (!["GET", "HEAD", "OPTIONS"].includes(request.method())) writes.push(request.url());
  });
  page.on("pageerror", (error) => errors.push(error.message));

  const opener = page.getByRole("button", { name: "Practice a change" });
  const help = page.getByRole("region", { name: "New to the desk?" });
  await help.getByText("Quick guide", { exact: true }).click();
  await expect(help.getByText("Check what readers see", { exact: true })).toBeVisible();
  await help.getByText("Quick guide", { exact: true }).click();
  if (process.env.JYOTI_HELP_SCREENSHOTS) await help.screenshot({ path: testInfo.outputPath("desk-help.png") });

  await opener.click();
  const practice = page.getByRole("dialog", { name: "Practice a schedule change" });
  await expect(practice).toHaveAccessibleDescription(/Nothing here changes the live schedule/);
  await expect(practice.getByRole("heading", { name: /Step 1 of 4/ })).toBeFocused();
  await practice.getByRole("button", { name: "Change", exact: true }).click();
  const dates = practice.locator("#practice-dates");
  const time = practice.locator("#practice-time");
  const selectedDate = (scope) => practice.getByRole("radio", { name: scope === "one" ? /Only Monday/ : /Every week/ });
  const next = practice.getByRole("button", { name: "Continue" });
  const save = practice.getByRole("button", { name: "Save", exact: true });
  const undo = practice.getByRole("button", { name: "Undo", exact: true });
  const replay = practice.getByRole("button", { name: /^Try changing/ });
  const secondChoice = firstChoice === "one" ? "all" : "one";

  await expect(practice.getByRole("heading", { name: /Step 2 of 4/ })).toBeFocused();
  await expect(dates.locator(".practice-picker-arrow")).toBeVisible();
  await next.click();
  await expect(dates.getByRole("status")).toHaveText("Pick one of the options, then press Continue.");

  for (const [scope, value, display] of [[firstChoice, "11", "11:00 AM"], [secondChoice, "10:30", "10:30 AM"]]) {
    await expect(selectedDate(scope)).not.toBeChecked();
    await selectedDate(scope).check();
    await expect(dates.getByRole("status")).toBeEmpty();
    await expect(dates.locator(".practice-picker-arrow")).toBeHidden();
    await expect(dates.locator(".practice-submit .practice-arrow")).toBeVisible();
    await next.click();
    await expect(time.getByLabel("Starts at")).toHaveValue("10");
    await save.click();
    await expect(time.getByRole("status")).toHaveText("Pick a different start time, then press Save.");
    await time.getByLabel("Starts at").selectOption(value);
    await expect(time.locator(".practice-submit .practice-arrow")).toBeVisible();
    await save.click();
    await expect(practice.locator("#practice-result-scope")).toHaveText(scope === "one" ? "Only June 8 changed." : "June 8 and later Mondays changed.");
    await expect(practice.locator("#practice-first-time")).toHaveText(display);
    await expect(practice.locator("#practice-next-time")).toHaveText(scope === "one" ? "10:00 AM" : display);
    if (process.env.JYOTI_HELP_SCREENSHOTS) await practice.screenshot({ path: testInfo.outputPath(`desk-practice-${scope}.png`) });
    await undo.click();
    await expect(practice.getByRole("heading", { name: "Practice change undone" })).toBeFocused();
    await expect(practice.getByText("Both Mondays are back to 10:00 AM.")).toBeVisible();
    if (scope === firstChoice) {
      await expect(replay).toHaveText(secondChoice === "all" ? "Try changing every week" : "Try changing one date");
      await replay.click();
      await expect(practice.getByRole("heading", { name: /Step 2 of 4/ })).toBeFocused();
    }
  }
  await expect(replay).toBeHidden();
  await expect(practice.getByText(/You’ve tried both options/)).toBeVisible();
  await practice.getByRole("button", { name: "Back to the desk" }).click();
  await expect(opener).toBeFocused();
  await expect(page.locator("#undo")).toBeHidden();
  expect(writes).toEqual([]);
  expect(errors).toEqual([]);
});

test("the practice is keyboard usable, resets on reopen, and fits a narrow phone", async ({ page }, testInfo) => {
  await page.setViewportSize({ width: 390, height: 740 });
  await page.emulateMedia({ reducedMotion: "reduce" });
  await signIn(page);
  const opener = page.getByRole("button", { name: "Practice a change" });
  const practice = page.getByRole("dialog", { name: "Practice a schedule change" });
  await opener.focus();
  await page.keyboard.press("Enter");
  await page.keyboard.press("Tab");
  await expect(practice.getByRole("button", { name: "Change", exact: true })).toBeFocused();
  await page.keyboard.press("Enter");
  if (process.env.JYOTI_HELP_SCREENSHOTS) await practice.screenshot({ path: testInfo.outputPath("desk-practice-phone.png") });
  await page.keyboard.press("Tab");
  const oneDate = practice.getByRole("radio", { name: /Only Monday/ });
  await expect(oneDate).toBeFocused();
  await page.keyboard.press("Space");
  await expect(oneDate).toBeChecked();
  await expect(practice.getByRole("button", { name: "Continue" })).toBeInViewport({ ratio: 1 });

  await page.setViewportSize({ width: 320, height: 540 });
  await page.evaluate(() => document.documentElement.style.setProperty("--text-base", "30px"));
  expect(await practice.evaluate((node) => {
    const scroll = node.querySelector(".practice-scroll");
    return scroll.scrollWidth <= scroll.clientWidth && node.getBoundingClientRect().right <= innerWidth;
  })).toBe(true);
  await expect(practice.getByRole("button", { name: "Back to the desk" })).toBeInViewport();
  await page.keyboard.press("Escape");
  await expect(opener).toBeFocused();
  await page.keyboard.press("Enter");
  await expect(practice.getByRole("heading", { name: /Step 1 of 4/ })).toBeFocused();
  await practice.getByRole("button", { name: "Change", exact: true }).click();
  await expect(oneDate).not.toBeChecked();
});

test("practice adding a one-time or weekly program, with validation and no schedule writes", async ({ page, request }, testInfo) => {
  await signIn(page);
  const paperBefore = await (await request.get("/data/schedule.json")).text();
  const network = [];
  const errors = [];
  page.on("request", (req) => { if (new URL(req.url()).origin === new URL(page.url()).origin) network.push(req.url()); });
  page.on("pageerror", (error) => errors.push(error.message));

  const opener = page.getByRole("button", { name: "Practice adding a program" });
  await opener.click();
  const practice = page.getByRole("dialog", { name: "Practice adding a program" });
  await expect(practice).toHaveAccessibleDescription(/Nothing here changes the live schedule/);
  await expect(practice.getByRole("heading", { name: /Step 1 of 3/ })).toBeFocused();
  const add = practice.getByRole("button", { name: /^\+ Add a program on Monday/ });
  if (process.env.JYOTI_HELP_SCREENSHOTS) await practice.screenshot({ path: testInfo.outputPath("practice-add-day.png") });
  await add.click();
  const name = practice.getByRole("textbox", { name: "Program name" });
  const start = practice.getByRole("combobox", { name: "Starts at" });
  const end = practice.getByRole("combobox", { name: "Ends at" });
  const date = practice.locator("#practice-add-date");
  const initialDate = await date.inputValue();
  const save = practice.getByRole("button", { name: "Save", exact: true });
  const status = practice.getByRole("status");
  const saveArrow = practice.locator("#practice-add-form .practice-submit .practice-arrow");
  await expect(practice.getByRole("radio", { name: "Just this once" })).toBeChecked();
  await expect(start).toHaveValue("10:00");
  await expect(end).toHaveValue("");
  await expect(saveArrow).toBeHidden();
  await save.click();
  await expect(status).toHaveText("Please give the program a name.");
  await expect(name).toBeFocused();
  await name.fill("Puzzle Club");
  await date.fill("");
  await save.click();
  await expect(status).toHaveText("Please choose a date.");
  await date.fill(initialDate);
  await end.selectOption("09:45");
  await save.click();
  await expect(status).toHaveText("The end time should be after the start time.");
  await end.selectOption("11:00");
  await expect(saveArrow).toBeVisible();
  await save.click();
  await expect(practice.getByRole("heading", { name: /Step 3 of 3/ })).toBeFocused();
  await expect(practice.getByText("Puzzle Club", { exact: true })).toBeVisible();
  await expect(practice.getByText(/Monday, .*10:00 to 11:00 AM/)).toBeVisible();
  await expect(practice.getByText("Just this once.", { exact: true })).toBeVisible();
  await practice.getByRole("button", { name: "Undo", exact: true }).click();
  await expect(practice.getByRole("heading", { name: "Practice program removed" })).toBeFocused();
  await expect(practice.getByText("Puzzle Club", { exact: true })).toBeHidden();

  await practice.getByRole("button", { name: "Try adding another program" }).click();
  await add.click();
  await expect(name).toBeEmpty();
  await expect(date).toHaveValue(initialDate);
  await name.fill("Book Club");
  await practice.getByRole("radio", { name: "Every Monday, from then on" }).check();
  await expect(practice.getByLabel("Starting on")).toBeVisible();
  await date.fill("2027-01-12");
  await expect(practice.getByRole("radio", { name: "Every Tuesday, from then on" })).toBeChecked();
  await start.selectOption("13:30");
  await save.click();
  await expect(practice.getByText("Tuesday, January 12, 1:30 PM", { exact: true })).toBeVisible();
  await expect(practice.getByText("Every Tuesday, from then on.", { exact: true })).toBeVisible();
  if (process.env.JYOTI_HELP_SCREENSHOTS) await practice.screenshot({ path: testInfo.outputPath("practice-add-saved.png") });
  await practice.getByRole("button", { name: "Back to the desk" }).click();
  await expect(opener).toBeFocused();
  await expect(page.locator("#undo")).toBeHidden();
  expect(network).toEqual([]);
  expect(errors).toEqual([]);
  expect(await (await request.get("/data/schedule.json")).text()).toBe(paperBefore);
});

test("adding practice works by keyboard and at large text sizes on a phone", async ({ page }, testInfo) => {
  await page.setViewportSize({ width: 390, height: 740 });
  await signIn(page);
  const opener = page.getByRole("button", { name: "Practice adding a program" });
  await opener.focus();
  await page.keyboard.press("Enter");
  const practice = page.getByRole("dialog", { name: "Practice adding a program" });
  const add = practice.getByRole("button", { name: /^\+ Add a program on Monday/ });
  await page.keyboard.press("Tab");
  await expect(add).toBeFocused();
  await page.keyboard.press("Enter");
  await expect(practice.getByRole("heading", { name: /Step 2 of 3/ })).toBeFocused();
  if (process.env.JYOTI_HELP_SCREENSHOTS) await practice.screenshot({ path: testInfo.outputPath("practice-add-phone.png") });
  await page.keyboard.press("Tab");
  await expect(practice.getByRole("radio", { name: "Just this once" })).toBeFocused();
  await page.keyboard.press("ArrowDown");
  await expect(practice.getByLabel("Starting on")).toBeVisible();
  await page.keyboard.press("Tab");
  const name = practice.getByRole("textbox", { name: "Program name" });
  await expect(name).toBeFocused();
  await page.keyboard.type("Practice Club");
  await page.setViewportSize({ width: 320, height: 540 });
  await page.evaluate(() => document.documentElement.style.setProperty("--text-base", "30px"));
  expect(await practice.locator(".practice-scroll").evaluate((node) => node.scrollWidth <= node.clientWidth)).toBe(true);
  await expect(practice.getByRole("button", { name: "Back to the desk" })).toBeInViewport({ ratio: 1 });
  await practice.getByRole("button", { name: "Never mind" }).click();
  await expect(practice.getByRole("heading", { name: /Step 1 of 3/ })).toBeFocused();
  await add.click();
  await expect(name).toBeEmpty();
  await expect(practice.getByRole("radio", { name: "Just this once" })).toBeChecked();
  await page.keyboard.press("Escape");
  await expect(opener).toBeFocused();
});
