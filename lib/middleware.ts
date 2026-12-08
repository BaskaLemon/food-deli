import { getAuthUser } from "./auth";

export const getUser = (req: Request) => getAuthUser(req);
