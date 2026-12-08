import { prismaMock, resetPrismaMock } from "./prisma-mock";

jest.mock("@/lib/prisma", () => ({ prisma: jest.requireActual("./prisma-mock").prismaMock }));
jest.mock("nanoid", () => ({ nanoid: () => "generated-id" }));

import { hashPassword, verifyToken } from "@/lib/auth";
import { POST as signUp } from "@/app/api/auth/sign-up/route";
import { POST as signIn } from "@/app/api/auth/sign-in/route";

const json = (body: unknown) =>
  new Request("http://localhost/api", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });

beforeEach(resetPrismaMock);
beforeAll(() => jest.spyOn(console, "error").mockImplementation(() => {}));

describe("POST /api/auth/sign-up", () => {
  it("rejects an invalid email", async () => {
    const res = await signUp(json({ email: "nope", password: "Secret#123" }));
    expect(res.status).toBe(400);
    expect(prismaMock.users.create).not.toHaveBeenCalled();
  });

  it("rejects a weak password the form would also reject", async () => {
    const res = await signUp(json({ email: "a@b.mn", password: "password" }));
    expect(res.status).toBe(400);
    expect(prismaMock.users.create).not.toHaveBeenCalled();
  });

  it("rejects an email that is already registered, ignoring case", async () => {
    prismaMock.users.findFirst.mockResolvedValue({ id: "x" });
    const res = await signUp(json({ email: "Baska@Mail.mn", password: "Secret#123" }));
    expect(res.status).toBe(400);
    expect(prismaMock.users.findFirst).toHaveBeenCalledWith({
      where: { email: { equals: "baska@mail.mn", mode: "insensitive" } },
    });
  });

  it("stores a hash, not the password, and never returns it", async () => {
    prismaMock.users.findFirst.mockResolvedValue(null);
    prismaMock.users.create.mockImplementation(async ({ data, select }) => {
      expect(data.password).not.toBe("Secret#123");
      expect(select).toEqual({ id: true, email: true, role: true });
      return { id: data.id, email: data.email, role: "USER" };
    });

    const res = await signUp(json({ email: "new@mail.mn", password: "Secret#123" }));
    const body = await res.json();

    expect(res.status).toBe(200);
    expect(body.user).toEqual({ id: "generated-id", email: "new@mail.mn", role: "USER" });
    expect(JSON.stringify(body)).not.toContain("password");
    expect(verifyToken(body.token)).toMatchObject({ id: "generated-id", role: "USER" });
  });
});

describe("POST /api/auth/sign-in", () => {
  it("gives the same answer for an unknown email and a wrong password", async () => {
    prismaMock.users.findFirst.mockResolvedValueOnce(null);
    const unknown = await signIn(json({ email: "ghost@mail.mn", password: "x" }));

    prismaMock.users.findFirst.mockResolvedValueOnce({
      id: "u1",
      email: "baska@mail.mn",
      password: await hashPassword("Secret#123"),
      role: "USER",
    });
    const wrong = await signIn(json({ email: "baska@mail.mn", password: "nope" }));

    expect(unknown.status).toBe(401);
    expect(wrong.status).toBe(401);
    expect(await unknown.json()).toEqual(await wrong.json());
  });

  it("returns a token and sets an httpOnly cookie on success", async () => {
    prismaMock.users.findFirst.mockResolvedValue({
      id: "u1",
      email: "baska@mail.mn",
      password: await hashPassword("Secret#123"),
      role: "USER",
    });

    const res = await signIn(json({ email: "baska@mail.mn", password: "Secret#123" }));
    const body = await res.json();

    expect(res.status).toBe(200);
    expect(body.user).toEqual({ id: "u1", email: "baska@mail.mn", role: "USER" });
    expect(res.headers.get("set-cookie")).toMatch(/token=.*HttpOnly/i);
  });
});
