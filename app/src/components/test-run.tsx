"use client";

// "Pay a test invoice": an invoice is paid before its contract exists, and a thief tries to take it, twice.
import StoryRun from "./story-run";

export default function TestRun() {
  return (
    <StoryRun
      start="Pay a test invoice"
      again="Pay another test invoice"
      // Loaded on press, so the landing doesn't download the network code up front.
      run={async (onStep) => (await import("@/lib/test-run")).runTestInvoice(onStep)}
    />
  );
}
