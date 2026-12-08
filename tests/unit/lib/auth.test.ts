import jwt from "jsonwebtoken";
import {
  comparePassword,
  getTokenFromRequest,
  hashPassword,
  requireAdmin,
  requireUser,
  signToken,
  verifyToken,
} from "@/lib/auth";

const req = (headers: Record<string, string> = {}) =>
  new Request("http://localhost/api/test", { headers });

describe("passwords", () => {
  it("hashes and verifies a password", async () => {
    const hash = await hashPassword("Secret#123");
    expect(hash).not.toBe("Secret#123");
    await expect(comparePassword("Secret#123", hash)).resolves.toBe(true);
    await expect(comparePassword("wrong", hash)).resolves.toBe(false);
  });
});

describe("tokens", () => {
  it("round-trips a signed token", () => {
    const token = signToken({ id: "u1", role: "USER" });
    expect(verifyToken(token)).toMatchObject({ id: "u1", role: "USER" });
  });

  it("rejects a token signed with another secret", () => {
    const forged = jwt.sign({ id: "u1", role: "ADMIN" }, "not-the-secret");
    expect(verifyToken(forged)).toBeNull();
  });

  it("rejects garbage", () => {
    expect(verifyToken("abc.def.ghi")).toBeNull();
  });
});

describe("getTokenFromRequest", () => {
  it("reads a bearer header", () => {
    expect(getTokenFromRequest(req({ authorization: "Bearer abc" }))).toBe("abc");
  });

  it("ignores the literal 'null' a logged-out browser sends", () => {
    expect(getTokenFromRequest(req({ authorization: "Bearer null" }))).toBeNull();
  });

  it("falls back to the token cookie", () => {
    expect(getTokenFromRequest(req({ cookie: "theme=dark; token=xyz" }))).toBe("xyz");
  });

  it("returns null when there is no token", () => {
    expect(getTokenFromRequest(req())).toBeNull();
  });
});

describe("guards", () => {
  const userToken = signToken({ id: "u1", role: "USER" });
  const adminToken = signToken({ id: "a1", role: "ADMIN" });

  it("requireUser returns 401 without a token", async () => {
    const result = requireUser(req());
    expect(result.error?.status).toBe(401);
  });

  it("requireUser accepts a valid token", () => {
    const result = requireUser(req({ authorization: `Bearer ${userToken}` }));
    expect(result.user).toMatchObject({ id: "u1" });
  });

  it("requireAdmin returns 403 for a normal user", () => {
    const result = requireAdmin(req({ authorization: `Bearer ${userToken}` }));
    expect(result.error?.status).toBe(403);
  });

  it("requireAdmin accepts an admin cookie", () => {
    const result = requireAdmin(req({ cookie: `token=${adminToken}` }));
    expect(result.user).toMatchObject({ id: "a1", role: "ADMIN" });
  });
});
