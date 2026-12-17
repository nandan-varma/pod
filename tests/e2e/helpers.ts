import { expect, type Page } from "@playwright/test"

export const BASE_URL = "http://localhost:5173"

export async function signInOrSignUp(
  page: Page,
  user: { name: string; email: string; password: string },
): Promise<void> {
  const signUp = await page.request.post("/api/auth/sign-up/email", {
    headers: { origin: BASE_URL },
    data: user,
  })
  if (!signUp.ok()) {
    const signIn = await page.request.post("/api/auth/sign-in/email", {
      headers: { origin: BASE_URL },
      data: { email: user.email, password: user.password },
    })
    expect(
      signIn.ok(),
      `could not sign in ${user.email}: ${signIn.status()} ${await signIn.text()}`,
    ).toBe(true)
  }
}

export async function signOut(page: Page): Promise<void> {
  await page.request.post("/api/auth/sign-out", { headers: { origin: BASE_URL }, data: {} })
}

/** Generates a real, playable PCM WAV file in memory for upload tests. */
export function makeWav(seconds: number, frequency = 440): Buffer {
  const sampleRate = 8000
  const samples = Math.floor(sampleRate * seconds)
  const buffer = Buffer.alloc(44 + samples * 2)
  buffer.write("RIFF", 0)
  buffer.writeUInt32LE(36 + samples * 2, 4)
  buffer.write("WAVE", 8)
  buffer.write("fmt ", 12)
  buffer.writeUInt32LE(16, 16)
  buffer.writeUInt16LE(1, 20)
  buffer.writeUInt16LE(1, 22)
  buffer.writeUInt32LE(sampleRate, 24)
  buffer.writeUInt32LE(sampleRate * 2, 28)
  buffer.writeUInt16LE(2, 32)
  buffer.writeUInt16LE(16, 34)
  buffer.write("data", 36)
  buffer.writeUInt32LE(samples * 2, 40)
  for (let i = 0; i < samples; i++) {
    buffer.writeInt16LE(
      Math.round(Math.sin((2 * Math.PI * frequency * i) / sampleRate) * 6000),
      44 + i * 2,
    )
  }
  return buffer
}

export const TINY_PNG = Buffer.from(
  "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==",
  "base64",
)

export async function audioCurrentTime(page: Page): Promise<number> {
  return page.evaluate(() => {
    const audio = document.querySelector("audio")
    return audio ? audio.currentTime : 0
  })
}

export async function waitForAudioTime(
  page: Page,
  minSeconds: number,
  timeout = 15_000,
): Promise<number> {
  const start = Date.now()
  let last = 0
  while (Date.now() - start < timeout) {
    last = await audioCurrentTime(page)
    if (last >= minSeconds) return last
    await page.waitForTimeout(150)
  }
  throw new Error(`audio currentTime stayed at ${last}s (wanted >= ${minSeconds}s)`)
}

export function collectPageErrors(page: Page): string[] {
  const errors: string[] = []
  page.on("pageerror", (error) => errors.push(error.message))
  page.on("console", (message) => {
    if (message.type() === "error") errors.push(message.text())
  })
  return errors
}
