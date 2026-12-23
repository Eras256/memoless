"use client";

// Links from the first version of Memoless (/pay/?to=W…, /dashboard/?contract=… or
// ?example=1) no longer open anything. Say so instead of showing an empty page.
import { useEffect, useState } from "react";

export default function OldLinkNote({ params, next }: { params: string[]; next: string }) {
  const [old, setOld] = useState(false);
  useEffect(() => {
    const search = new URLSearchParams(window.location.search);
    setOld(params.some((p) => search.has(p)));
  }, [params]);
  if (!old) return null;
  return (
    <p className="saved-note" role="note">
      That link is from the first version of Memoless and no longer works. {next}
    </p>
  );
}
