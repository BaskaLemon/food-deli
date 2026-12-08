import { expect, test } from "@playwright/test";
import { query, signIn, signUp, uniqueEmail } from "./helpers";

test.describe("customer journey", () => {
  test("sign up, sign in, add food to the cart and check out", async ({ page }) => {
    const email = uniqueEmail("customer");

    await signUp(page, email);
    await signIn(page, email);

    // Add two Khuushuur and one Suutei Tsai from the menu.
    const addKhuushuur = page.getByRole("button", { name: "Add Khuushuur to cart" });
    await addKhuushuur.click();
    await addKhuushuur.click();
    await page.getByRole("button", { name: "Add Suutei Tsai to cart" }).click();

    await page.getByRole("button", { name: "Open cart" }).click();
    await page.getByPlaceholder("Enter delivery address...").fill("Khan-Uul, 18th khoroo, Stadium Orgil");

    const checkout = page.getByRole("button", { name: /Checkout/ });
    await expect(checkout).toHaveText("Checkout • $27.00");
    await checkout.click();

    await expect(page.getByText("Your order has been successfully placed!")).toBeVisible();

    // The order is stored with the server-calculated total and the address the customer typed.
    const [order] = await query<{ total_price: string; address: string; status: string }>(
      `SELECT o.total_price, o.address, o.status
         FROM food_orders o JOIN users u ON u.id = o.user_id
        WHERE u.email = $1`,
      [email],
    );
    expect(Number(order.total_price)).toBe(27);
    expect(order.address).toBe("Khan-Uul, 18th khoroo, Stadium Orgil");
    expect(order.status).toBe("PENDING");

    // It shows up in the customer's order history.
    await page.getByRole("button", { name: "Back to menu" }).click();
    await page.getByRole("button", { name: "Open cart" }).click();
    await page.getByRole("button", { name: "Order", exact: true }).click();
    await expect(page.getByText("$27.00")).toBeVisible();
  });

  test("checkout without an address shows an error and places nothing", async ({ page }) => {
    const email = uniqueEmail("no-address");
    await signUp(page, email);
    await signIn(page, email);

    await page.evaluate(() => localStorage.removeItem("delivery_address"));
    await page.getByRole("button", { name: "Add Tsuivan to cart" }).click();
    await page.getByRole("button", { name: "Open cart" }).click();
    await page.getByPlaceholder("Enter delivery address...").fill("");
    await page.getByRole("button", { name: /Checkout/ }).click();

    await expect(page.getByText("Please enter a delivery address")).toBeVisible();
    const orders = await query(
      "SELECT 1 FROM food_orders o JOIN users u ON u.id = o.user_id WHERE u.email = $1",
      [email],
    );
    expect(orders).toHaveLength(0);
  });

  test("sign-up form keeps Continue disabled for an invalid email", async ({ page }) => {
    await page.goto("/sign-up");
    await page.getByPlaceholder("Enter your email address").fill("not-an-email");
    await expect(page.getByText("Please enter a valid email.")).toBeVisible();
    await expect(page.getByRole("button", { name: "Continue" })).toBeDisabled();
  });

  test("wrong password shows a generic error", async ({ page }) => {
    await page.goto("/sign-in");
    await page.getByPlaceholder("Enter your email address").fill("nobody@nomnom.test");
    await page.getByPlaceholder("Password").fill("Wrong#12345");
    await page.getByRole("button", { name: "Let's go" }).click();
    await expect(page.getByText("Invalid email or password")).toBeVisible();
  });
});
