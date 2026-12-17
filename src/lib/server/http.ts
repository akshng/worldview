import "server-only";
import { NextResponse } from "next/server";
import type { ZodError } from "zod";
import { env } from "@/lib/env";

export function json<T>(data: T, init: { status?: number; headers?: Record<string, string> } = {}) {
  return NextResponse.json(data, {
    status: init.status ?? 200,
    headers: { "Cache-Control": "no-store", ...init.headers },
  });
}

export function badRequest(error: ZodError | string) {
  const details =
    typeof error === "string"
      ? undefined
      : error.issues.map((i) => ({ path: i.path.join("."), message: i.message }));
  return json({ error: typeof error === "string" ? error : "Invalid request", details }, { status: 400 });
}

export function notFound(what = "Not found") {
  return json({ error: what }, { status: 404 });
}

export function serverError(err: unknown) {
  console.error("[api]", err);
  return json({ error: "Internal server error" }, { status: 500 });
}

/** Wrap a handler so unexpected errors become a clean 500 instead of a crash page. */
export function handler<A extends unknown[]>(fn: (...args: A) => Promise<Response>) {
  return async (...args: A) => {
    try {
      // Next.js compresses responses itself (since 16.4 also for route handlers);
      // compressing here too made large JSON double-gzipped and unreadable in browsers.
      return await fn(...args);
    } catch (err) {
      return serverError(err);
    }
  };
}

/**
 * Admin actions: require ADMIN_TOKEN when set; otherwise the request must come from this
 * computer and not from another website. (req.url's host is the server's bind address,
 * not the caller's, so the Host header and Fetch Metadata are what count. src/proxy.ts
 * enforces the same rules for every /api route.)
 */
export function isAdminRequest(req: Request): boolean {
  const token = env().ADMIN_TOKEN;
  if (token) return req.headers.get("authorization") === `Bearer ${token}`;
  const host = req.headers.get("host") ?? "";
  if (!/^(127\.0\.0\.1|localhost|\[::1\])(:\d{1,5})?$/i.test(host)) return false;
  const site = req.headers.get("sec-fetch-site");
  return !site || site === "same-origin" || site === "none";
}

/**
 * decodeURIComponent for a route param, or null when the percent-encoding is malformed
 * (e.g. "%E0%A4%A"), so routes answer 400 instead of throwing a URIError (500).
 */
export function decodeParam(raw: string): string | null {
  try {
    return decodeURIComponent(raw);
  } catch {
    return null;
  }
}
