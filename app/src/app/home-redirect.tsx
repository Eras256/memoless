"use client";

import { useEffect } from "react";

// Payment links made before /pay existed point at /?to=W…&amount=…; send them on.
export default function HomeRedirect() {
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    if (params.has("to")) {
      const base = process.env.NEXT_PUBLIC_BASE_PATH ?? "";
      window.location.replace(`${base}/pay/?${params}`);
    }
  }, []);
  return null;
}
