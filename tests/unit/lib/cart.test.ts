/**
 * @jest-environment jsdom
 */
import { addToCart, clearCart, getCart, getCartTotal, removeFromCart } from "@/lib/cart";

const burger = { id: "burger", name: "Burger", price: 12.5, image_url: "/b.png" };
const cola = { id: "cola", name: "Cola", price: 2, image_url: "/c.png" };

beforeEach(() => localStorage.clear());

describe("cart", () => {
  it("starts empty", () => {
    expect(getCart()).toEqual([]);
    expect(getCartTotal()).toBe(0);
  });

  it("adds a new item with quantity 1", () => {
    addToCart(burger);
    expect(getCart()).toEqual([{ ...burger, quantity: 1 }]);
  });

  it("increments quantity when the same dish is added again", () => {
    addToCart(burger);
    addToCart(burger);
    expect(getCart()).toEqual([{ ...burger, quantity: 2 }]);
  });

  it("totals price times quantity across items", () => {
    addToCart(burger);
    addToCart(burger);
    addToCart(cola);
    expect(getCartTotal()).toBe(27);
  });

  it("removes one dish and keeps the rest", () => {
    addToCart(burger);
    addToCart(cola);
    removeFromCart("burger");
    expect(getCart().map((i) => i.id)).toEqual(["cola"]);
  });

  it("clears the cart", () => {
    addToCart(burger);
    clearCart();
    expect(getCart()).toEqual([]);
  });
});
