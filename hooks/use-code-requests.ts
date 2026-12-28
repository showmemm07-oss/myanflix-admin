"use client";

import { useEffect } from "react";
import { useRole } from "@/lib/context/role-context";
import { useAsyncData } from "@/lib/hooks/use-async-data";
import { useDebouncedCallback } from "@/lib/hooks/use-debounced-callback";
import { getSocket, onResync } from "@/lib/socket";
import { userService } from "@/services/api/userService";

/** Runs `refetch` when a customer asks for a new withdrawal code, or a request is settled. */
export function useCodeRequestsChanged(refetch: () => void) {
  const refetchSoon = useDebouncedCallback(refetch, 250);
  useEffect(() => {
    const socket = getSocket();
    const handleChange = () => refetchSoon();
    socket?.on("withdrawal-code-requests.changed", handleChange);
    const stopResync = onResync(refetchSoon);
    return () => {
      socket?.off("withdrawal-code-requests.changed", handleChange);
      stopResync();
    };
  }, [refetchSoon]);
}

/** How many customers wait for an answer: the number in the menu. */
export function useCodeRequestCount(): number {
  const { can } = useRole();
  const allowed = can("USERS.WITHDRAWAL_CODE_RESET");
  const { data, refetch } = useAsyncData(
    async () => (allowed ? (await userService.getWithdrawalCodeRequests({ limit: 1 })).total : 0),
    [allowed],
  );
  useCodeRequestsChanged(refetch);
  return data ?? 0;
}
