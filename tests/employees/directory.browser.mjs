import assert from "node:assert/strict";
import { after, before, describe, it } from "node:test";
import { fileURLToPath } from "node:url";
import { readFile } from "node:fs/promises";
import postcss from "postcss";
import tailwind from "@tailwindcss/postcss";
import { build } from "esbuild";
import { chromium } from "playwright-core";

const here = fileURLToPath(new URL(".", import.meta.url));
const root = fileURLToPath(new URL("../../", import.meta.url));
let browser, bundle, styles;

before(async () => {
  const from = root + "app/globals.css";
  styles = (await postcss([tailwind({ base: root })]).process(
    await readFile(from, "utf8"), { from },
  )).css;
  const result = await build({
    absWorkingDir: root, entryPoints: [here + "fixture.jsx"], bundle: true,
    write: false, jsx: "automatic", define: { "process.env.NODE_ENV": '"production"' },
    banner: { js: 'var process = {env:{NODE_ENV:"production"}};' },
    plugins: [{
      name: "employees-test-boundaries",
      setup(build) {
        build.onResolve({ filter: /^(next\/(navigation|image)|@\/app\/admin\/actions|@\/components\/admin\/toast-provider)$/ },
          () => ({ path: here + "boundaries.mjs" }));
        build.onResolve({ filter: /^\.\/actions$/ }, args =>
          /\/employment-type-form\.tsx$/.test(args.importer)
            ? { path: here + "boundaries.mjs" } : undefined);
      },
    }],
  });
  bundle = result.outputFiles[0].text;
  browser = await chromium.launch({ channel: "chrome", headless: true });
});
after(async () => browser?.close());

const all = ["An", "Binh", "Chi", "Dao", "Ha", "Nam", "Mai", "Lan", "Son"];
const other = view => view === "Table" ? "Card" : "Table";

async function open(t, view, viewer = "Ha", results = [], empty = false, hasLocalSlides = false) {
  const page = await browser.newPage();
  const errors = [];
  page.on("pageerror", e => errors.push(e.message));
  t.after(async () => { await page.close(); assert.deepEqual(errors, []); });
  page.setDefaultTimeout(4000);
  await page.context().route("http://employees.test/**", route =>
    route.fulfill({ contentType: "text/html", body: '<div id="root"></div>' }));
  await page.goto("http://employees.test/");
  await page.evaluate(state => { window.scenario = state; },
    { viewer, results, empty, hasLocalSlides, calls: [], messages: [], refreshes: 0 });
  await page.addStyleTag({ content: styles });
  await page.addScriptTag({ content: bundle });
  const state = () => page.evaluate(() => window.scenario);
  const button = name => page.getByRole("button", { name, exact: true });
  const select = name => page.getByRole("combobox", { name, exact: true });
  const tab = name => page.getByRole("tab", { name, exact: true });
  const dialog = page.getByRole("dialog");
  const confirm = dialog.getByRole("button", { name: "Delete User" });
  async function filters(chapter = "", type = "", role = "") {
    await select("Chapter").selectOption(chapter);
    await select("Employment Type").selectOption(type);
    await select("Role").selectOption(role);
  }
  async function expectRows(names, mode = view) {
    assert.equal(await tab(mode).getAttribute("aria-selected"), "true");
    const rows = page.locator(mode === "Table" ? "tbody tr" : "article");
    assert.equal(await rows.count(), names.length);
    const actions = rows.getByRole("button", { name: /^Actions for / });
    assert.deepEqual(await actions.evaluateAll(nodes => nodes.map(node => node.getAttribute("aria-label"))),
      names.map(name => "Actions for " + name));
  }
  async function menu(name) {
    await button("Actions for " + name).click();
    await page.getByRole("menu").waitFor();
  }
  async function prompt(name) {
    await menu(name);
    await page.getByRole("menuitem", { name: "Delete User" }).click();
    await dialog.waitFor();
    assert((await dialog.innerText()).includes(name + "@example.test"));
    assert.match(await dialog.innerText(), /may create a new SmartHire account/);
  }
  await tab(view).click();
  return { page, state, button, select, tab, dialog, confirm, filters, expectRows, menu, prompt };
}

for (const view of ["Table", "Card"]) {
  describe(view, () => {
    it("opens the default development deck for an employee even with no database rows", async t => {
      const { page, button, filters } = await open(t, view, "Binh", [], true, true);
      const details = button("Employee Details");
      await filters("", "", "Admin");
      assert(await details.isDisabled());
      await button("Reset").click();
      const opened = page.waitForEvent("popup");
      await details.click();
      const deck = await opened;
      await deck.waitForURL("http://employees.test/employees/details");
      await deck.close();
      await page.getByText("No employees yet").waitFor();
    });

    it("opens Employee Details in a new tab and keeps all filters", async t => {
      const { page, filters, button, expectRows } = await open(t, view, "An");
      await filters("ux", "Intern", "Admin");
      assert(await button("Employee Details").isDisabled());
      await filters("be", "Intern", "Employees");
      const opened = page.waitForEvent("popup");
      await button("Employee Details").click();
      const details = await opened;
      await details.waitForURL("http://employees.test/employees/details?chapter=be&employmentType=Intern&role=Employees");
      assert(await details.evaluate(() => window.opener === null));
      await details.close();
      await page.getByRole("menu").waitFor({ state: "hidden" });
      await expectRows(["Binh"]);
    });

    it("filters head, members, unassigned employees, both types and all roles", async t => {
      const { page, button, filters, expectRows } = await open(t, view);
      await expectRows(all);
      assert(await button("Reset").isDisabled());
      const unassigned = page.locator(view === "Table" ? "tbody tr" : "article").filter({ has: button("Actions for Mai") });
      assert.match(await unassigned.innerText(), /None assigned/);
      assert.match(await unassigned.innerText(), /Not specified/);
      for (const [chapter, type, role, names] of [
        ["be", "", "", ["An", "Binh", "Dao", "Son"]],
        ["ux", "", "", ["Chi", "Ha"]],
        ["", "Full-time", "", ["An", "Ha", "Son"]],
        ["", "Intern", "", ["Binh", "Chi", "Dao"]],
        ["", "", "Employees", ["Binh", "Chi", "Mai"]],
        ["", "", "Recruiter", ["An", "Dao"]],
        ["", "", "HR", ["Ha", "Lan"]],
        ["", "", "Admin", ["Nam", "Son"]],
        ["be", "Full-time", "", ["An", "Son"]],
        ["be", "", "Recruiter", ["An", "Dao"]],
        ["", "Intern", "Employees", ["Binh", "Chi"]],
        ["be", "Intern", "Recruiter", ["Dao"]],
        ["be", "Intern", "Employees", ["Binh"]],
      ]) {
        await filters(chapter, type, role);
        await expectRows(names);
      }
    });

    it("retains filters across views, clears one, then resets all", async t => {
      const { filters, select, button, tab, expectRows } = await open(t, view);
      await filters("be", "Intern", "Employees");
      await tab(other(view)).click();
      await expectRows(["Binh"], other(view));
      await tab(view).click();
      await expectRows(["Binh"]);
      await select("Role").selectOption("");
      await expectRows(["Binh", "Dao"]);
      await select("Role").selectOption("HR");
      await button("Reset").click();
      await expectRows(all);
      for (const field of ["Chapter", "Employment Type", "Role"]) assert.equal(await select(field).inputValue(), "");
    });

    it("shows only the no-match message with one toolbar Reset", async t => {
      const { page, button, filters, expectRows } = await open(t, view);
      await filters("be", "Intern", "HR");
      await expectRows([]);
      await page.getByText("No employees match your filters").waitFor();
      assert.equal(await button("Reset").count(), 1);
      assert.equal(await page.getByText("No employees yet").count(), 0);
      await button("Reset").click();
      await expectRows(all);
    });

    it("distinguishes an empty directory", async t => {
      const { page, button } = await open(t, view, "Ha", [], true);
      assert(await button("Employee Details").isDisabled());
      await page.getByText("No employees yet").waitFor();
      assert.equal(await page.getByText("No employees match your filters").count(), 0);
    });

    for (const [viewer, role, manager] of [
      ["Ha", "HR", true], ["Nam", "Admin", true], ["An", "Chapter Head", false],
      ["Dao", "Recruiter", false], ["Binh", "Employees", false],
    ]) {
      it(role + " menu permissions for self, admin, HR and other employees", async t => {
        const { menu, page } = await open(t, view, viewer);
        for (const target of new Set([viewer, "Son", "Lan", "Dao", "Chi"])) {
          await menu(target);
          const items = await page.getByRole("menuitem").allTextContents();
          const allowed = manager && target !== viewer && target !== "Son";
          const expected = ["View Profile"];
          if (allowed) expected.push("Delete User");
          assert.deepEqual(items.map(text => text.trim()), expected);
          await page.keyboard.press("Escape");
          await page.getByRole("menu").waitFor({ state: "hidden" });
        }
      });
    }

    for (const viewer of ["Ha", "Nam"]) {
      it(viewer + " cancels, dismisses and confirms the selected employee only", async t => {
        const { page, state, prompt, filters, expectRows, confirm, button, tab, dialog } = await open(t, view, viewer);
        await filters("be", "Intern");
        await prompt("Dao");
        await button("Cancel").click();
        await dialog.waitFor({ state: "hidden" });
        await prompt("Binh");
        await page.keyboard.press("Escape");
        await dialog.waitFor({ state: "hidden" });
        assert.deepEqual((await state()).calls, []);
        await expectRows(["Binh", "Dao"]);
        await prompt("Binh");
        await confirm.click();
        await dialog.waitFor({ state: "hidden" });
        assert.deepEqual((await state()).calls, ["binh"]);
        assert.equal((await state()).messages[0][0], "success");
        await expectRows(["Dao"]);
        await tab(other(view)).click();
        await expectRows(["Dao"], other(view));
        await button("Reset").click();
        await expectRows(all.filter(name => name !== "Binh"), other(view));
      });
    }

    it("blocks duplicate submission, Cancel and Escape while pending", async t => {
      const { page, prompt, confirm, button, state, dialog } = await open(t, view, "Ha", ["pending"]);
      await prompt("Chi");
      await confirm.click();
      await page.waitForFunction(() => !!window.finishDelete);
      assert(await confirm.isDisabled());
      assert(await button("Cancel").isDisabled());
      await page.keyboard.press("Escape");
      assert(await dialog.isVisible());
      await page.evaluate(() => window.finishDelete());
      await dialog.waitFor({ state: "hidden" });
      assert.deepEqual((await state()).calls, ["chi"]);
    });

    it("refreshes stale results when another manager already deleted the target", async t => {
      const { page, filters, prompt, confirm, dialog, state, expectRows } = await open(t, view, "Ha", ["not_found"]);
      await filters("be", "Intern", "Employees");
      await prompt("Binh");
      await confirm.click();
      await dialog.waitFor({ state: "hidden" });
      await page.getByText("No employees match your filters").waitFor();
      assert.equal((await state()).refreshes, 1);
      assert.deepEqual((await state()).messages, [["error", "Employee already removed"]]);
      await expectRows([]);
    });

    for (const failure of ["error", "throw"]) {
      it(failure + " keeps the dialog and employee until a successful retry", async t => {
        const { page, state, prompt, confirm, dialog, expectRows } = await open(t, view, "Nam", [failure]);
        await prompt("Chi");
        await confirm.click();
        await page.waitForFunction(() => window.scenario.messages.length === 1);
        assert.equal((await state()).messages[0][0], "error");
        assert.equal((await state()).deleted, undefined);
        assert(await dialog.isVisible());
        assert(await confirm.isEnabled());
        await confirm.click();
        await dialog.waitFor({ state: "hidden" });
        assert.deepEqual((await state()).calls, ["chi", "chi"]);
        await expectRows(all.filter(name => name !== "Chi"));
      });
    }
  });
}

describe("Employee Details", () => {
  async function details(t, overrides = {}) {
    const page = await browser.newPage();
    t.after(() => page.close());
    page.setDefaultTimeout(5000);
    await page.context().route("http://employees.test/**", route =>
      route.fulfill({ contentType: "text/html", body: '<div id="root"></div>' }));
    await page.goto("http://employees.test/employees/details");
    await page.evaluate(details => { window.scenario = { details, calls: [], messages: [] }; }, {
      id: "binh", username: "Binh", email: "binh@example.test",
      fields: { about: "", phone: "", birthDate: "" },
      ...overrides,
    });
    await page.addStyleTag({ content: styles });
    await page.addScriptTag({ content: bundle });
    await page.locator("article").waitFor();
    return { page, button: name => page.getByRole("button", { name, exact: true }) };
  }

  it("scrolls one profile per gesture, selects a name, and respects both ends", async t => {
    const { page, button } = await details(t);
    const stage = page.getByRole("region", { name: "Employee slide" });
    const active = async name => {
      await page.locator("article h2").getByText(name, { exact: true }).waitFor();
      assert.equal(await button(name).getAttribute("aria-current"), "step");
    };
    assert.equal(await button("Previous").count() + await button("Next").count(), 0);
    await active("Binh");
    await stage.hover();
    await page.mouse.wheel(0, 120);
    await active("Chi");
    await page.mouse.wheel(0, -120);
    await active("Binh");
    await button("Son").click();
    await active("Son");
    await page.keyboard.press("ArrowRight");
    await active("Son");
    await button("An").click();
    await active("An");
    await page.keyboard.press("ArrowLeft");
    await active("An");
    await page.keyboard.press("ArrowRight");
    await active("Binh");
    await stage.evaluate(element => {
      for (let i = 0; i < 10; i++) element.dispatchEvent(new WheelEvent("wheel", { deltaY: 50 }));
    });
    await active("Chi");
    assert.equal(await page.evaluate(() => window.scenario.calls.length), 6);
  });

  it("keeps gestures within the list or a long profile", async t => {
    const { page, button } = await details(t, {
      fields: { about: "Line\n".repeat(90), phone: "", birthDate: "" },
    });
    const stage = page.getByRole("region", { name: "Employee slide" });
    await page.setViewportSize({ width: 1000, height: 500 });
    await page.getByRole("navigation", { name: "Employees" }).hover();
    await page.mouse.wheel(0, 125);
    await page.waitForFunction(() => document.querySelector("nav").scrollTop > 0);
    await stage.hover();
    await page.mouse.wheel(0, 160);
    await page.waitForFunction(() => document.querySelector("[aria-label='Employee slide']").scrollTop > 0);
    assert.equal(await button("Binh").getAttribute("aria-current"), "step");
    assert.deepEqual(await page.evaluate(() => window.scenario.calls), []);
  });

  it("swipes on phones, keeps the selected name visible and avoids horizontal page overflow", async t => {
    const { page, button } = await details(t);
    await button("Son").click();
    await page.locator("article h2").getByText("Son").waitFor();
    await page.setViewportSize({ width: 390, height: 844 });
    await page.waitForFunction(() => document.querySelector('[aria-current="step"]').getBoundingClientRect().right <= innerWidth);
    await button("Binh").click();
    await page.locator("article h2").getByText("Binh").waitFor();
    const cdp = await page.context().newCDPSession(page);
    await cdp.send("Emulation.setTouchEmulationEnabled", { enabled: true });
    async function swipe(from, to) {
      for (const [type, x] of [["touchStart", from], ["touchMove", to], ["touchEnd", null]]) {
        await cdp.send("Input.dispatchTouchEvent", { type, touchPoints: x ? [{ x, y: 390 }] : [] });
      }
    }
    await swipe(310, 85);
    await page.locator("article h2").getByText("Chi").waitFor();
    await swipe(75, 310);
    await page.locator("article h2").getByText("Binh").waitFor();
    await button("Son").click();
    await page.locator("article h2").getByText("Son").waitFor();
    assert(await button("Son").evaluate(el => el.getBoundingClientRect().right <= innerWidth));
    assert(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
  });

  for (const [viewer, canEdit, canEditPhoto] of [
    ["owner", true, true], ["HR", true, true], ["admin", true, false], ["colleague", false, false],
  ]) {
    it("only allows navigation for " + viewer + " even with old permission flags", async t => {
      const { page } = await details(t, { canEdit, canEditPhoto, photo: "/old" });
      assert.equal(await page.locator("form, input, textarea, [contenteditable], header button, article button").count(), 0);
      assert.equal(await page.locator("article .sh-avatar").innerText(), "B");
      assert.deepEqual(await page.locator("article dd").allTextContents(), ["—", "—", "binh@example.test"]);
      assert.equal(await page.getByText("About").count(), 0);
      assert.deepEqual(await page.evaluate(() => window.scenario.calls), []);
    });
  }

  it("shows the saved profile avatar, formatted date, contact details and About", async t => {
    const avatar = "data:image/gif;base64,R0lGODlhAQABAAD/ACwAAAAAAQABAAACADs=";
    const { page } = await details(t, {
      avatar, fields: { birthDate: "2000-02-29", phone: "0123456789", about: "Music\nTravel" },
    });
    const image = page.locator("article img");
    await image.waitFor();
    assert.equal(await image.getAttribute("src"), avatar);
    assert.deepEqual(await page.locator("article dd").allTextContents(), ["29/02/2000", "0123456789", "binh@example.test"]);
    assert.equal(await page.locator("article section p").textContent(), "Music\nTravel");
  });

  it("keeps partial dates intact and handles unavailable images and very long names on mobile", async t => {
    const { page } = await details(t, {
      avatar: "/broken", username: "A".repeat(180), email: "b".repeat(90) + "@example.test",
      fields: { birthDate: "1996", phone: "", about: " " },
    });
    await page.setViewportSize({ width: 375, height: 812 });
    await page.locator("article .sh-avatar").waitFor();
    await page.getByText("Year of birth").waitFor();
    assert.equal(await page.locator("article dd").first().textContent(), "1996");
    assert.equal(await page.getByText("About").count(), 0);
    assert(await page.locator("article").evaluate(el => el.scrollWidth <= el.clientWidth));
  });
});
