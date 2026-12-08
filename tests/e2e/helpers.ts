import { expect, type Page } from "@playwright/test";
import pg from "pg";

export const uniqueEmail = (label: string) =>
  `${label}-${Date.now()}-${Math.floor(Math.random() * 1e4)}@nomnom.test`;

export const STRONG_PASSWORD = "Nomnom#2026";

export async function signUp(page: Page, email: string, password = STRONG_PASSWORD) {
  await page.goto("/sign-up");
  await page.getByPlaceholder("Enter your email address").fill(email);
  await page.getByRole("button", { name: "Continue" }).click();
  await page.getByPlaceholder("Enter password").fill(password);
  await page.getByPlaceholder("Confirm password").fill(password);
  await page.getByRole("button", { name: "Submit" }).click();
  await expect(page).toHaveURL(/\/sign-in$/);
}

export async function signIn(page: Page, email: string, password = STRONG_PASSWORD) {
  await page.goto("/sign-in");
  await page.getByPlaceholder("Enter your email address").fill(email);
  await page.getByPlaceholder("Password").fill(password);
  await page.getByRole("button", { name: "Let's go" }).click();
  await expect(page).toHaveURL(/\/$/);
  await expect(page.getByRole("button", { name: "Account menu" })).toBeVisible();
}

/** Runs a query against the same database the app under test uses. */
export async function query<T = Record<string, unknown>>(sql: string, params: unknown[] = []) {
  const client = new pg.Client({ connectionString: process.env.DATABASE_URL });
  await client.connect();
  try {
    const { rows } = await client.query(sql, params);
    return rows as T[];
  } finally {
    await client.end();
  }
}
