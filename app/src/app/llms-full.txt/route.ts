// The README and the pages it links to, as plain text for tools that read the site, so they never disagree.
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { GITHUB_URL } from "@/lib/site";

export const dynamic = "force-static";

const FILES = ["README.md", "JUDGES.md", "docs/how-it-works.md", "docs/evidence.md", "docs/comparison.md", "docs/testers.md", "docs/limits.md", "docs/self-review.md", "spec/README.md", "AGENTS.md", "SECURITY.md"];

export function GET() {
  // Links to files in the repo only work from the repo: make them absolute.
  const text = FILES.map((file) =>
    readFileSync(join(process.cwd(), "..", file), "utf8").replace(
      /\]\((?!https?:|#|mailto:)([^)]+)\)/g,
      (_, path) => `](${new URL(path, `${GITHUB_URL}/blob/main/${file}`)})`,
    ),
  ).join("\n\n");
  return new Response(text, { headers: { "content-type": "text/plain; charset=utf-8" } });
}
