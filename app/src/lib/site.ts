// Links shared by the navbar, the footer and the pages.
export const GITHUB_URL = "https://github.com/Eras256/memoless";

/** GitHub Pages serves the site under /memoless; empty locally. */
export const SITE_URL = `https://eras256.github.io${process.env.NEXT_PUBLIC_BASE_PATH ?? ""}`;

/** Title, description and address of a page, for search results and link previews. */
export function pageMeta(path: string, title: string, description: string) {
  const url = `${SITE_URL}${path}`;
  // public/og/: one 1200x630 picture per page, drawn for this repo.
  const picture = path.replaceAll("/", "") || "home";
  return {
    title,
    description,
    alternates: { canonical: url, types: { "text/plain": `${SITE_URL}/llms.txt` } },
    openGraph: {
      title,
      description,
      url,
      siteName: "Memoless",
      type: "website" as const,
      images: [{ url: `${SITE_URL}/og/${picture}.png`, width: 1200, height: 630, alt: title }],
    },
  };
}
