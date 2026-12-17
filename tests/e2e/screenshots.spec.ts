import { mkdirSync } from "node:fs"
import { resolve } from "node:path"
import { type Browser, expect, type Page, test } from "@playwright/test"
import { signInOrSignUp, waitForAudioTime } from "./helpers"

const OUT_DIR = resolve(process.env.POD_SCREENSHOT_DIR ?? "test-results/screenshots")
mkdirSync(OUT_DIR, { recursive: true })

const UPLOADER = {
  name: "Pod Uploader",
  email: "uploader@example.com",
  password: "test-password-123",
}
const THEMES = ["light", "dark"] as const

async function settle(page: Page) {
  await page.waitForLoadState("networkidle").catch(() => undefined)
  await page.evaluate(async () => {
    await document.fonts.ready
  })
  await page.waitForTimeout(350)
}

async function seedTheme(page: Page, theme: (typeof THEMES)[number]) {
  await page.emulateMedia({ colorScheme: theme })
  await page.addInitScript((value) => {
    try {
      localStorage.setItem("pod-theme", value)
    } catch {
      // ignore
    }
  }, theme)
}

async function openHome(browser: Browser, theme: (typeof THEMES)[number]) {
  const context = await browser.newContext({
    viewport: { width: 1440, height: 1000 },
    colorScheme: theme,
  })
  const page = await context.newPage()
  await seedTheme(page, theme)
  await page.goto("/")
  await expect(page.getByRole("heading", { name: "Featured shows" })).toBeVisible()
  await settle(page)
  return { context, page }
}

for (const theme of THEMES) {
  test(`screenshots (${theme})`, async ({ browser }) => {
    // Desktop: home, command palette, episode, upload
    {
      const { context, page } = await openHome(browser, theme)
      await page.screenshot({ path: resolve(OUT_DIR, `home-${theme}.png`) })
      console.log(`SCREENSHOT ${resolve(OUT_DIR, `home-${theme}.png`)}`)

      await page.keyboard.press("Meta+k")
      const palette = page.getByRole("dialog")
      await expect(palette).toBeVisible()
      await page.keyboard.type("design")
      await expect(palette.getByRole("option").first()).toBeVisible()
      await settle(page)
      await page.screenshot({ path: resolve(OUT_DIR, `command-palette-${theme}.png`) })
      console.log(`SCREENSHOT ${resolve(OUT_DIR, `command-palette-${theme}.png`)}`)
      await page.keyboard.press("Escape")

      const heroHref = await page.locator('a[href^="/episodes/"]').first().getAttribute("href")
      expect(heroHref).toBeTruthy()
      await page.goto(heroHref ?? "/")
      await expect(page.getByRole("heading", { level: 1 })).not.toBeEmpty()
      await settle(page)
      await page.screenshot({ path: resolve(OUT_DIR, `episode-${theme}.png`) })
      console.log(`SCREENSHOT ${resolve(OUT_DIR, `episode-${theme}.png`)}`)

      await signInOrSignUp(page, UPLOADER)
      await page.goto("/upload")
      await expect(page.getByRole("heading", { name: "Publish an episode" })).toBeVisible()
      await settle(page)
      await page.screenshot({ path: resolve(OUT_DIR, `upload-${theme}.png`), fullPage: true })
      console.log(`SCREENSHOT ${resolve(OUT_DIR, `upload-${theme}.png`)}`)
      await context.close()
    }

    // Mobile: expanded player sheet
    {
      const context = await browser.newContext({
        viewport: { width: 390, height: 844 },
        deviceScaleFactor: 2,
        isMobile: true,
        hasTouch: true,
        colorScheme: theme,
      })
      const page = await context.newPage()
      await seedTheme(page, theme)
      await page.goto("/")
      await expect(page.getByRole("heading", { name: "Featured shows" })).toBeVisible()
      await seedTheme(page, theme)
      await page
        .getByRole("button", { name: /Play episode|Pause episode/ })
        .first()
        .click()
      await waitForAudioTime(page, 0.6)
      await page.getByRole("button", { name: "Open full player" }).click()
      await expect(page.getByRole("dialog")).toBeVisible()
      await expect(page.getByText("Now playing")).toBeVisible()
      await page.waitForTimeout(500)
      await page.screenshot({ path: resolve(OUT_DIR, `player-expanded-mobile-${theme}.png`) })
      console.log(`SCREENSHOT ${resolve(OUT_DIR, `player-expanded-mobile-${theme}.png`)}`)
      await context.close()
    }
  })
}
