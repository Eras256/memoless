// The README as plain text for tools that read the site, so the two never disagree.
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { GITHUB_URL } from "@/lib/site";

export const dynamic = "force-static";

export function GET() {
  const readme = readFileSync(join(process.cwd(), "..", "README.md"), "utf8");
  // Links to files in the repo only work from the repo: make them absolute.
  const text = readme.replace(/\]\((?!https?:|#|mailto:)([^)]+)\)/g, `](${GITHUB_URL}/blob/main/$1)`);
  return new Response(text, { headers: { "content-type": "text/plain; charset=utf-8" } });
}
