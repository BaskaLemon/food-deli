import jwt from "jsonwebtoken";
import bcrypt from "bcrypt";

export type TokenPayload = { id: string; role: string };

const getSecret = () => {
  const secret = process.env.JWT_SECRET;
  if (!secret) throw new Error("JWT_SECRET is not set");
  return secret;
};

export const hashPassword = (password: string) => bcrypt.hash(password, 10);

export const comparePassword = (password: string, hash: string) =>
  bcrypt.compare(password, hash);

export const signToken = (payload: TokenPayload) =>
  jwt.sign(payload, getSecret(), { expiresIn: "7d" });

export const verifyToken = (token: string): TokenPayload | null => {
  try {
    return jwt.verify(token, getSecret()) as TokenPayload;
  } catch {
    return null;
  }
};

/** Reads the JWT from an `Authorization: Bearer` header, falling back to the `token` cookie. */
export const getTokenFromRequest = (req: Request): string | null => {
  const header = req.headers.get("authorization");
  if (header?.startsWith("Bearer ")) {
    const token = header.slice("Bearer ".length).trim();
    if (token && token !== "null" && token !== "undefined") return token;
  }

  const cookie = req.headers.get("cookie");
  if (!cookie) return null;
  for (const part of cookie.split(";")) {
    const [name, ...rest] = part.trim().split("=");
    if (name === "token" && rest.length) return decodeURIComponent(rest.join("="));
  }
  return null;
};

export const getAuthUser = (req: Request): TokenPayload | null => {
  const token = getTokenFromRequest(req);
  return token ? verifyToken(token) : null;
};

type AuthResult =
  | { user: TokenPayload; error?: undefined }
  | { user?: undefined; error: Response };

export const requireUser = (req: Request): AuthResult => {
  const user = getAuthUser(req);
  if (!user) {
    return { error: Response.json({ error: "Unauthorized" }, { status: 401 }) };
  }
  return { user };
};

export const requireAdmin = (req: Request): AuthResult => {
  const result = requireUser(req);
  if (result.error) return result;
  if (result.user.role !== "ADMIN") {
    return { error: Response.json({ error: "Forbidden" }, { status: 403 }) };
  }
  return result;
};
