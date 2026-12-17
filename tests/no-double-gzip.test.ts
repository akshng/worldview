import { readdirSync, readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { handler, json } from "@/lib/server/http";

describe("API responses", () => {
  it("are not compressed by the app (Next.js compresses them; doing it twice breaks browsers)", async () => {
    const big = { events: Array.from({ length: 2000 }, (_, i) => ({ id: `e${i}`, title: "x".repeat(40) })) };
    const route = handler(async (req: Request) => json({ ...big, path: new URL(req.url).pathname }));
    const res = await route(new Request("http://127.0.0.1:3000/api/events", { headers: { "accept-encoding": "gzip, br" } }));
    expect(res.headers.get("content-encoding")).toBeNull();
    expect((await res.json()).events).toHaveLength(2000);
  });

  it("no server code sets Content-Encoding itself (the map layers did, and browsers got unreadable data)", () => {
    const src = path.resolve(__dirname, "../src");
    const bad = (readdirSync(src, { recursive: true }) as string[])
      .filter((f) => /\.tsx?$/.test(f))
      .filter((f) => /\[\s*"Content-Encoding"\s*\]|"Content-Encoding"\s*[:,]|\bgzipSync\b/i.test(readFileSync(path.join(src, f), "utf8")));
    expect(bad).toEqual([]);
  });
});
