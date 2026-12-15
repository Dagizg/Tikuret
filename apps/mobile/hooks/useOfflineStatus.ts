import { useEffect, useState } from "react";
import { AppState } from "react-native";
import { isOffline, subscribeOffline, syncOfflineChanges } from "../services/api";

export function useOfflineStatus() {
  const [offline, setOfflineState] = useState(isOffline());

  useEffect(() => {
    const unsubscribe = subscribeOffline(setOfflineState);
    const subscription = AppState.addEventListener("change", (state) => {
      if (state === "active") {
        void syncOfflineChanges().catch(() => undefined);
      }
    });
    return () => {
      unsubscribe();
      subscription.remove();
    };
  }, []);

  return offline;
}
