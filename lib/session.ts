import "server-only";
import { cookies } from "next/headers";
import { COOKIE_NAME, verifySession, type SessionPayload } from "./session-token";

export async function getSession(): Promise<SessionPayload | null> {
  const store = await cookies();
  const token = store.get(COOKIE_NAME)?.value;
  if (!token) return null;
  return verifySession(token);
}

