"use client";

// "Try to fool the account": the customer signs a fake invoice, and their own account refuses it (contracts/guard).
import StoryRun from "./story-run";

export default function GuardRun() {
  return (
    <StoryRun
      start="Try to fool the account"
      again="Try to fool another account"
      run={async (onStep) => (await import("@/lib/test-run")).runTestGuard(onStep)}
    />
  );
}
