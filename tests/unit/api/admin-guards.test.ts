import { prismaMock, resetPrismaMock } from "./prisma-mock";

jest.mock("@/lib/prisma", () => ({ prisma: jest.requireActual("./prisma-mock").prismaMock }));
jest.mock("nanoid", () => ({ nanoid: () => "generated-id" }));
jest.mock("@vercel/blob", () => ({ put: jest.fn(async () => ({ url: "https://blob/x.png" })) }));

import { signToken } from "@/lib/auth";
import * as dishes from "@/app/api/dishes/route";
import * as dish from "@/app/api/dishes/[id]/route";
import * as categories from "@/app/api/categories/route";
import * as category from "@/app/api/categories/[id]/route";
import * as upload from "@/app/api/upload/route";
import * as adminOrders from "@/app/api/admin/orders/route";
import * as adminOrder from "@/app/api/admin/orders/[id]/route";

const userToken = signToken({ id: "u1", role: "USER" });
const adminToken = signToken({ id: "a1", role: "ADMIN" });

type Handler = (req: Request, ctx: { params: Promise<{ id: string }> }) => Promise<Response>;

const ctx = { params: Promise.resolve({ id: "1" }) };

const makeRequest = (method: string, token?: string, viaCookie = false) =>
  new Request("http://localhost/api/x", {
    method,
    headers: {
      "Content-Type": "application/json",
      ...(token && !viaCookie ? { Authorization: `Bearer ${token}` } : {}),
      ...(token && viaCookie ? { cookie: `token=${token}` } : {}),
    },
    body: method === "GET" ? undefined : JSON.stringify({ id: "1", status: "DELIVERED" }),
  });

const protectedRoutes: [string, string, Handler][] = [
  ["POST /api/dishes", "POST", dishes.POST as Handler],
  ["DELETE /api/dishes", "DELETE", dishes.DELETE as Handler],
  ["PATCH /api/dishes/[id]", "PATCH", dish.PATCH as Handler],
  ["DELETE /api/dishes/[id]", "DELETE", dish.DELETE as Handler],
  ["POST /api/categories", "POST", categories.POST as Handler],
  ["DELETE /api/categories/[id]", "DELETE", category.DELETE as Handler],
  ["POST /api/upload", "POST", upload.POST as Handler],
  ["GET /api/admin/orders", "GET", adminOrders.GET as Handler],
  ["PATCH /api/admin/orders/[id]", "PATCH", adminOrder.PATCH as Handler],
];

beforeEach(resetPrismaMock);
beforeAll(() => jest.spyOn(console, "error").mockImplementation(() => {}));

describe.each(protectedRoutes)("%s", (_name, method, handler) => {
  it("returns 401 for anonymous visitors and touches nothing", async () => {
    const res = await handler(makeRequest(method), ctx);
    expect(res.status).toBe(401);
    for (const model of Object.values(prismaMock)) {
      for (const fn of Object.values(model)) expect(fn).not.toHaveBeenCalled();
    }
  });

  it("returns 403 for signed-in customers", async () => {
    const res = await handler(makeRequest(method, userToken), ctx);
    expect(res.status).toBe(403);
  });

  it("lets an admin through using the login cookie", async () => {
    const res = await handler(makeRequest(method, adminToken, true), ctx);
    expect([401, 403]).not.toContain(res.status);
  });
});

describe("public read routes stay public", () => {
  it("GET /api/dishes works without a login", async () => {
    prismaMock.dishes.findMany.mockResolvedValue([]);
    const res = await dishes.GET(new Request("http://localhost/api/dishes"));
    expect(res.status).toBe(200);
  });

  it("GET /api/categories works without a login", async () => {
    prismaMock.categories.findMany.mockResolvedValue([]);
    const res = await categories.GET();
    expect(res.status).toBe(200);
  });
});

describe("PATCH /api/admin/orders/[id]", () => {
  const patch = (status: unknown) =>
    adminOrder.PATCH(
      new Request("http://localhost/api/admin/orders/o1", {
        method: "PATCH",
        headers: { Authorization: `Bearer ${adminToken}`, "Content-Type": "application/json" },
        body: JSON.stringify({ status }),
      }),
      { params: Promise.resolve({ id: "o1" }) },
    );

  it("rejects an unknown status", async () => {
    const res = await patch("STOLEN");
    expect(res.status).toBe(400);
    expect(prismaMock.food_orders.update).not.toHaveBeenCalled();
  });

  it("returns 404 for a missing order", async () => {
    prismaMock.food_orders.findUnique.mockResolvedValue(null);
    const res = await patch("DELIVERED");
    expect(res.status).toBe(404);
  });

  it("updates a real order", async () => {
    prismaMock.food_orders.findUnique.mockResolvedValue({ id: "o1" });
    prismaMock.food_orders.update.mockResolvedValue({ id: "o1", status: "DELIVERED" });
    const res = await patch("DELIVERED");
    expect(res.status).toBe(200);
  });
});

describe("GET /api/admin/orders", () => {
  it("never includes password hashes", async () => {
    prismaMock.food_orders.findMany.mockResolvedValue([]);
    prismaMock.food_orders.count.mockResolvedValue(0);
    await adminOrders.GET(
      new Request("http://localhost/api/admin/orders", {
        headers: { Authorization: `Bearer ${adminToken}` },
      }),
    );
    const include = prismaMock.food_orders.findMany.mock.calls[0][0].include;
    expect(include.users.select.password).toBeUndefined();
  });
});
