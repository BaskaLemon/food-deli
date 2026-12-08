import {
  MAX_QUANTITY_PER_ITEM,
  OrderValidationError,
  parseOrderItems,
  priceOrder,
} from "@/lib/orders";

describe("parseOrderItems", () => {
  it("rejects an empty or missing item list", () => {
    expect(() => parseOrderItems([])).toThrow(OrderValidationError);
    expect(() => parseOrderItems(undefined)).toThrow(OrderValidationError);
    expect(() => parseOrderItems("pizza")).toThrow(OrderValidationError);
  });

  it.each([0, -1, 1.5, "2", MAX_QUANTITY_PER_ITEM + 1])(
    "rejects quantity %p",
    (quantity) => {
      expect(() => parseOrderItems([{ dish_id: "a", quantity }])).toThrow(
        OrderValidationError,
      );
    },
  );

  it("requires a dish id on every item", () => {
    expect(() => parseOrderItems([{ quantity: 1 }])).toThrow(OrderValidationError);
  });

  it("merges duplicate dishes into one line", () => {
    expect(
      parseOrderItems([
        { dish_id: "a", quantity: 2 },
        { dish_id: "b", quantity: 1 },
        { dish_id: "a", quantity: 3 },
      ]),
    ).toEqual([
      { dish_id: "a", quantity: 5 },
      { dish_id: "b", quantity: 1 },
    ]);
  });

  it("rejects merged lines that go over the per-item limit", () => {
    expect(() =>
      parseOrderItems([
        { dish_id: "a", quantity: 60 },
        { dish_id: "a", quantity: 60 },
      ]),
    ).toThrow(OrderValidationError);
  });

  it("ignores any price the client sends", () => {
    expect(parseOrderItems([{ dish_id: "a", quantity: 1, price: 0.01 }])).toEqual([
      { dish_id: "a", quantity: 1 },
    ]);
  });
});

describe("priceOrder", () => {
  const dishes = [
    { id: "burger", price: "12.50" },
    { id: "cola", price: 2.1 },
  ];

  it("prices items from the database, not the client", () => {
    const { items, total } = priceOrder(
      [
        { dish_id: "burger", quantity: 2 },
        { dish_id: "cola", quantity: 3 },
      ],
      dishes,
    );
    expect(items).toEqual([
      { dish_id: "burger", quantity: 2, price: 12.5 },
      { dish_id: "cola", quantity: 3, price: 2.1 },
    ]);
    expect(total).toBe(31.3);
  });

  it("avoids floating-point drift", () => {
    const { total } = priceOrder(
      [{ dish_id: "x", quantity: 3 }],
      [{ id: "x", price: 0.1 }],
    );
    expect(total).toBe(0.3);
  });

  it("rejects dishes that don't exist", () => {
    expect(() => priceOrder([{ dish_id: "ghost", quantity: 1 }], dishes)).toThrow(
      "Dish ghost is not available",
    );
  });

  it("rejects dishes without a valid price", () => {
    expect(() =>
      priceOrder([{ dish_id: "x", quantity: 1 }], [{ id: "x", price: null }]),
    ).toThrow(OrderValidationError);
    expect(() =>
      priceOrder([{ dish_id: "x", quantity: 1 }], [{ id: "x", price: "abc" }]),
    ).toThrow(OrderValidationError);
  });
});
