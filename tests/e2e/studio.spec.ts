import { expect, test } from "@playwright/test";
import { sample } from "../../lib/demo";
test("offline demo, cards, exam visibility, scoring, history and missed retry", async ({
  page,
  context,
}) => {
  await page.goto("/");
  await page.getByRole("button", { name: "Try Demo" }).waitFor();
  await context.setOffline(true);
  await page.getByRole("button", { name: "Try Demo" }).click();
  await page.getByRole("button", { name: "Flashcards", exact: true }).click();
  await page.getByRole("button", { name: "Flip study card" }).click();
  await expect(
    page.getByRole("button", { name: "Flip study card" }),
  ).toContainText("known targets");
  await page.getByRole("button", { name: "Known", exact: true }).click();
  await expect(page.getByText("1 known · 0 need review")).toBeVisible();
  await page.getByRole("button", { name: "Quiz", exact: true }).click();
  await page.getByLabel("Quiz mode").selectOption("Exam");
  await page.getByRole("button", { name: "Start quiz" }).click();
  await page.getByRole("button", { name: /Pairs of features/ }).click();
  await expect(
    page.getByText(sample.quiz[0].explanation, { exact: true }),
  ).toHaveCount(0);
  await page.getByRole("button", { name: "Next", exact: true }).click();
  page.once("dialog", (d) => d.accept());
  await page.getByRole("button", { name: "Submit quiz" }).click();
  await expect(page.getByText("10%", { exact: true })).toBeVisible();
  await expect(
    page.getByText(/1 correct · 0 incorrect · 9 unanswered/),
  ).toBeVisible();
  await page.getByRole("button", { name: "Practice missed questions" }).click();
  await page.getByRole("button", { name: "Start quiz" }).click();
  await expect(page.getByText(/Question 1 of 9/)).toBeVisible();
  await context.setOffline(false);
  await page.reload();
  await page.getByRole("button", { name: "Study history" }).click();
  await page
    .getByRole("button", { name: /^Foundations of machine learning/ })
    .click();
  await expect(page.getByText(/Question 1 of 9/)).toBeVisible();
});
test("mobile navigation and practice feedback", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/");
  await page.getByRole("button", { name: "Toggle navigation" }).click();
  await page.getByRole("button", { name: "How it works", exact: true }).click();
  await page.getByRole("button", { name: "Try Demo" }).click();
  await page.getByRole("button", { name: "Quiz", exact: true }).click();
  await page.getByRole("button", { name: "Start quiz" }).click();
  await page.getByRole("button", { name: /Only unlabeled/ }).click();
  await expect(
    page.getByRole("status").filter({ hasText: "Correct answer" }),
  ).toBeVisible();
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= innerWidth,
    ),
  ).toBe(true);
});
test("pasted source and recoverable API error", async ({ page }) => {
  await page.goto("/");
  await page.getByRole("button", { name: "Start Studying" }).click();
  await page.getByRole("button", { name: "Generate study set" }).click();
  await expect(page.getByText(/Add at least 100/)).toBeVisible();
  await page.getByRole("button", { name: "Example notes" }).click();
  await page.route("**/api/study/generate", (r) =>
    r.fulfill({ status: 503, json: { error: "Generation unavailable" } }),
  );
  await page.getByRole("button", { name: "Generate study set" }).click();
  await expect(page.locator(".error[role=alert]")).toContainText(
    "Generation unavailable",
  );
  await page.unroute("**/api/study/generate");
  await page.route("**/api/study/generate", (r) =>
    r.fulfill({ json: { data: sample } }),
  );
  await page.getByRole("button", { name: "Retry", exact: true }).click();
  await expect(page.getByRole("heading", { name: sample.title })).toBeVisible();
});
for (const fixture of ["lecture", "empty", "scanned", "encrypted"])
  test("PDF extraction · " + fixture, async ({ page }) => {
    await page.goto("/");
    await page.getByRole("button", { name: "Start Studying" }).click();
    await page.getByRole("button", { name: "Upload PDF" }).click();
    await page
      .getByLabel("Lecture PDF")
      .setInputFiles("tests/fixtures/" + fixture + ".pdf");
    let extracted: unknown;
    await page.route("**/api/study/generate", (r) => {
      extracted = r.request().postDataJSON().segments;
      return r.fulfill({ status: 503, json: { error: "Captured source" } });
    });
    await page.getByRole("button", { name: "Generate study set" }).click();
    await expect(page.locator(".error[role=alert]")).toContainText(
      fixture === "lecture" || fixture === "scanned"
        ? "Captured source"
        : fixture === "encrypted"
          ? /password|encrypted/i
          : /OCR/,
    );
    if (fixture === "scanned")
      expect(JSON.stringify(extracted)).toMatch(/lecture/i);
    if (fixture === "lecture")
      expect(extracted).toMatchObject([{ ref: "Page 1" }, { ref: "Page 2" }]);
  });
test("keeps original page labels and unlocks PDFs locally", async ({
  page,
}) => {
  await page.goto("/");
  await page.getByRole("button", { name: "Start Studying" }).click();
  await page.getByRole("button", { name: "Upload PDF" }).click();
  const bodies: string[] = [];
  await page.route("**/api/study/generate", (r) => {
    bodies.push(r.request().postData() || "");
    return r.fulfill({ status: 503, json: { error: "Captured source" } });
  });
  await page
    .getByLabel("Lecture PDF")
    .setInputFiles("tests/fixtures/lecture.pdf");
  await page.getByPlaceholder("All pages or 1-20").fill("2");
  const generate = page.getByRole("button", { name: "Generate study set" });
  await generate.click();
  await expect.poll(() => bodies.length).toBe(1);
  expect(JSON.parse(bodies[0]).segments).toMatchObject([{ ref: "Page 2" }]);
  await page.getByRole("button", { name: "Dismiss", exact: true }).click();
  await page
    .getByLabel("Lecture PDF")
    .setInputFiles("tests/fixtures/encrypted.pdf");
  await page.getByText("Password-protected PDF", { exact: true }).click();
  await page.getByLabel("PDF password", { exact: true }).fill("fixture-only");
  await generate.click();
  await expect.poll(() => bodies.length).toBe(2);
  expect(bodies[1]).not.toContain("fixture-only");
  expect(JSON.parse(bodies[1]).segments[0].text).toContain("synthetic");
});
test("keeps selectable text and recognizes dark screenshots on the same slide", async ({
  page,
}) => {
  await page.goto("/");
  await page.getByRole("button", { name: "Start Studying" }).click();
  await page.getByRole("button", { name: "Upload PDF" }).click();
  await page
    .getByLabel("Lecture PDF")
    .setInputFiles("tests/fixtures/mixed.pdf");
  await page.route("**/api/study/generate", (r) =>
    r.fulfill({
      status: 503,
      json: { error: r.request().postDataJSON().segments[0].text },
    }),
  );
  await page.getByRole("button", { name: "Generate study set" }).click();
  const captured = page.locator(".error[role=alert]");
  await expect(captured).toContainText("process sequence data");
  await expect(captured).toContainText(/carries memory/i);
});
