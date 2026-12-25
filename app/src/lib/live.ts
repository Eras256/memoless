import { useSyncExternalStore } from "react";

const never = () => () => {};

/** False in the page as it arrives, true once its code runs. Before that, a press would do nothing. */
export function useLive(): boolean {
  return useSyncExternalStore(
    never,
    () => true,
    () => false,
  );
}
