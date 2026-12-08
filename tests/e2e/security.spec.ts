import { expect, test } from "@playwright/test";
import fixtures from "./fixtures.json";
import { query, signIn, signUp, uniqueEmail } from "./helpers";

const ADMIN = fixtures.admin;

test.describe("admin pages", () => {
  test("anonymous visitors are sent to sign in", async ({ page }) => {
    for (const path of ["/admin", "/food-menu"]) {
      await page.goto(path);
      await expect(page).toHaveURL(/\/sign-in$/);
    }
  });

  test("customers can't open the admin pages", async ({ page }) => {
    const email = uniqueEmail("nosy");
    await signUp(page, email);
    await signIn(page, email);

    for (const path of ["/admin", "/food-menu"]) {
      await page.goto(path);
      await expect(page).toHaveURL(/\/$/);
    }
  });

  test("an admin can open the orders dashboard", async ({ page }) => {
    await signIn(page, ADMIN.email, ADMIN.password);
    await page.goto("/admin");
    await expect(page).toHaveURL(/\/admin$/);
  });
});

test.describe("API protection", () => {
  test("anonymous users can't create or delete dishes", async ({ request }) => {
    const create = await request.post("/api/dishes", {
      data: { name: "Free food", price: 0, category_id: 1 },
    });
    expect(create.status()).toBe(401);

    const remove = await request.delete("/api/dishes/dish-khuushuur");
    expect(remove.status()).toBe(401);

    const [dish] = await query("SELECT id FROM dishes WHERE id = 'dish-khuushuur'");
    expect(dish).toBeDefined();
  });

  test("the old all-orders endpoint no longer leaks data", async ({ request }) => {
    const res = await request.get("/api/orders/anything");
    expect(res.status()).toBe(401);
    expect(await res.text()).not.toContain("password");
  });

  test("a customer can't set their own price", async ({ request }) => {
    const email = uniqueEmail("haggler");
    const signUpRes = await request.post("/api/auth/sign-up", {
      data: { email, password: "Haggle#2026" },
    });
    const { token } = await signUpRes.json();

    const res = await request.post("/api/orders", {
      headers: { Authorization: `Bearer ${token}` },
      data: {
        address: "Bayangol",
        total: 0.01,
        items: [{ dish_id: "dish-tsuivan", quantity: 2, price: 0.01 }],
      },
    });
    expect(res.status()).toBe(200);
    expect(Number((await res.json()).total_price)).toBe(30);
  });

  test("sign-up never returns the password hash", async ({ request }) => {
    const res = await request.post("/api/auth/sign-up", {
      data: { email: uniqueEmail("hash"), password: "Hash#20266" },
    });
    expect(res.status()).toBe(200);
    expect(await res.text()).not.toMatch(/\$2[aby]\$/);
  });
});
