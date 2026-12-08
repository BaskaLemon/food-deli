import { prismaMock, resetPrismaMock } from "./prisma-mock";

jest.mock("@/lib/prisma", () => ({ prisma: jest.requireActual("./prisma-mock").prismaMock }));
jest.mock("nanoid", () => ({ nanoid: () => "generated-id" }));

import { signToken } from "@/lib/auth";
import { GET as listOrders, POST as placeOrder } from "@/app/api/orders/route";
import { GET as getOrder } from "@/app/api/orders/[id]/route";

const userToken = signToken({ id: "u1", role: "USER" });

const orderRequest = (body: unknown, token: string | null = userToken) =>
  new Request("http://localhost/api/orders", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
    },
    body: JSON.stringify(body),
  });

const params = (id: string) => ({ params: Promise.resolve({ id }) });

beforeEach(() => {
  resetPrismaMock();
  prismaMock.dishes.findMany.mockResolvedValue([
    { id: "burger", price: "12.50" },
    { id: "cola", price: "2.00" },
  ]);
  prismaMock.food_orders.create.mockImplementation(async ({ data }) => data);
});
beforeAll(() => jest.spyOn(console, "error").mockImplementation(() => {}));

describe("POST /api/orders", () => {
  it("requires a signed-in user", async () => {
    const res = await placeOrder(orderRequest({ items: [] }, null));
    expect(res.status).toBe(401);
  });

  it("requires a delivery address", async () => {
    const res = await placeOrder(
      orderRequest({ address: "  ", items: [{ dish_id: "burger", quantity: 1 }] }),
    );
    expect(res.status).toBe(400);
  });

  it("charges database prices even if the client sends a fake total", async () => {
    const res = await placeOrder(
      orderRequest({
        address: "Khan-Uul, 18th khoroo",
        total: 0.01,
        items: [
          { dish_id: "burger", quantity: 2, price: 0.01 },
          { dish_id: "cola", quantity: 1, price: 0.01 },
        ],
      }),
    );

    expect(res.status).toBe(200);
    const { data } = prismaMock.food_orders.create.mock.calls[0][0];
    expect(data.total_price).toBe(27);
    expect(data.food_order_items.create).toEqual([
      { id: "generated-id", dish_id: "burger", quantity: 2, price: 12.5 },
      { id: "generated-id", dish_id: "cola", quantity: 1, price: 2 },
    ]);
  });

  it("saves the delivery address on the order", async () => {
    await placeOrder(
      orderRequest({
        address: "Khan-Uul, 18th khoroo",
        items: [{ dish_id: "cola", quantity: 1 }],
      }),
    );
    const { data } = prismaMock.food_orders.create.mock.calls[0][0];
    expect(data.address).toBe("Khan-Uul, 18th khoroo");
    expect(data.user_id).toBe("u1");
  });

  it("rejects a dish that doesn't exist", async () => {
    const res = await placeOrder(
      orderRequest({ address: "UB", items: [{ dish_id: "ghost", quantity: 1 }] }),
    );
    expect(res.status).toBe(400);
    expect(prismaMock.food_orders.create).not.toHaveBeenCalled();
  });
});

describe("GET /api/orders", () => {
  it("only returns the signed-in user's orders", async () => {
    prismaMock.food_orders.findMany.mockResolvedValue([]);
    const res = await listOrders(
      new Request("http://localhost/api/orders", {
        headers: { Authorization: `Bearer ${userToken}` },
      }),
    );
    expect(res.status).toBe(200);
    expect(prismaMock.food_orders.findMany).toHaveBeenCalledWith(
      expect.objectContaining({ where: { user_id: "u1" } }),
    );
  });
});

describe("GET /api/orders/[id]", () => {
  it("no longer lists everyone's orders to anonymous visitors", async () => {
    const res = await getOrder(new Request("http://localhost/api/orders/x"), params("x"));
    expect(res.status).toBe(401);
    expect(prismaMock.food_orders.findMany).not.toHaveBeenCalled();
  });

  it("returns 404 for another user's order", async () => {
    prismaMock.food_orders.findFirst.mockResolvedValue(null);
    const res = await getOrder(
      new Request("http://localhost/api/orders/o2", {
        headers: { Authorization: `Bearer ${userToken}` },
      }),
      params("o2"),
    );
    expect(res.status).toBe(404);
    expect(prismaMock.food_orders.findFirst).toHaveBeenCalledWith(
      expect.objectContaining({ where: { id: "o2", user_id: "u1" } }),
    );
  });
});
