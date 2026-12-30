"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { useRole } from "@/lib/context/role-context";
import { useDebouncedCallback } from "@/lib/hooks/use-debounced-callback";
import { newestFirst, RequestNews, type PendingRequest } from "@/lib/pending-requests";
import type { Permission } from "@/lib/permissions";
import {
  depositFromCreatedEvent,
  withdrawalFromCreatedEvent,
  type DepositCreatedEvent,
  type WithdrawalCreatedEvent,
} from "@/lib/realtime-rows";
import { getSocket, onResync } from "@/lib/socket";
import { depositService } from "@/services/api/depositService";
import { withdrawalService } from "@/services/api/withdrawalService";
import type { Deposit } from "@/types/deposit";
import type { Withdrawal } from "@/types/withdrawal";

/** Of each kind; the bell's number still counts all of them. */
const MAX_ITEMS = 8;

interface Queue {
  items: PendingRequest[];
  total: number;
}

const EMPTY_QUEUE: Queue = { items: [], total: 0 };

/** Where the bell reads one kind of request; it follows the same permission as that kind's page. */
interface Source<Created> {
  permission: Permission;
  createdEvent: string;
  updatedEvent: string;
  load: () => Promise<Queue>;
  fromCreated: (event: Created) => PendingRequest;
}

const fromDeposit = ({ id, userName, amount, paymentMethod, createdAt }: Deposit): PendingRequest =>
  ({ kind: "deposit", id, userName, amount, method: paymentMethod, createdAt });

const fromWithdrawal = ({ id, userName, amount, accountType, createdAt }: Withdrawal): PendingRequest =>
  ({ kind: "withdrawal", id, userName, amount, method: accountType, createdAt });

const DEPOSITS: Source<DepositCreatedEvent> = {
  permission: "DEPOSITS.VIEW",
  createdEvent: "deposit.created",
  updatedEvent: "deposit.updated",
  load: async () => {
    const { items, total } = await depositService.getAll({ status: "PENDING", limit: MAX_ITEMS });
    return { items: items.map(fromDeposit), total };
  },
  fromCreated: (event) => fromDeposit(depositFromCreatedEvent(event)),
};

const WITHDRAWALS: Source<WithdrawalCreatedEvent> = {
  permission: "WITHDRAWALS.VIEW",
  createdEvent: "withdrawal.created",
  updatedEvent: "withdrawal.updated",
  load: async () => {
    const { items, total } = await withdrawalService.getAll({ status: "PENDING", limit: MAX_ITEMS });
    return { items: items.map(fromWithdrawal), total };
  },
  fromCreated: (event) => fromWithdrawal(withdrawalFromCreatedEvent(event)),
};

function usePendingRequests<Created>(source: Source<Created>, announce: (request: PendingRequest) => void) {
  const { can } = useRole();
  const allowed = can(source.permission);
  const [queue, setQueue] = useState(EMPTY_QUEUE);
  const requestVersion = useRef(0);
  const news = useRef(new RequestNews());

  const refresh = useCallback(() => {
    if (!allowed) return;
    const version = ++requestVersion.current;
    source
      .load()
      .then((loaded) => {
        if (version !== requestVersion.current) return;
        setQueue(loaded);
        news.current.missedIn(loaded.items).forEach(announce);
      })
      .catch(() => {});
  }, [allowed, source, announce]);
  const reconcile = useDebouncedCallback(refresh, 250);

  useEffect(() => {
    if (!allowed) return;

    refresh();

    // A lost connection loses its live messages: read the list again after it.
    const stopResync = onResync(reconcile);
    const socket = getSocket();
    const handleCreated = (event: Created) => {
      const request = source.fromCreated(event);
      requestVersion.current += 1;
      setQueue((prev) => prev.items.some(({ id }) => id === request.id) ? prev : {
        items: [request, ...prev.items].slice(0, MAX_ITEMS),
        total: prev.total + 1,
      });
      if (news.current.isNew(request)) announce(request);
      reconcile();
    };
    const handleUpdated = ({ id, status }: { id: string; status: Deposit["status"] | Withdrawal["status"] }) => {
      if (status === "PENDING") return;
      requestVersion.current += 1;
      setQueue((prev) => {
        const items = prev.items.filter((item) => item.id !== id);
        return items.length === prev.items.length ? prev : { items, total: Math.max(0, prev.total - 1) };
      });
      reconcile();
    };

    socket?.on(source.createdEvent, handleCreated);
    socket?.on(source.updatedEvent, handleUpdated);
    return () => {
      requestVersion.current += 1;
      stopResync();
      socket?.off(source.createdEvent, handleCreated);
      socket?.off(source.updatedEvent, handleUpdated);
    };
  }, [allowed, source, announce, refresh, reconcile]);

  // Filtered on read rather than cleared in the effect: if the permission is
  // revoked mid-session the bell empties immediately, without a second render
  // pass just to zero the list out.
  return { ...(allowed ? queue : EMPTY_QUEUE), refresh };
}

/**
 * The admin bell's data: every deposit and withdrawal still waiting for
 * staff. Seeded from the API, then kept current by the live messages.
 * `announce` runs once for each request that arrives while the page is open.
 */
export function useAdminNotifications(announce: (request: PendingRequest) => void) {
  const deposits = usePendingRequests(DEPOSITS, announce);
  const withdrawals = usePendingRequests(WITHDRAWALS, announce);
  return {
    items: newestFirst([...deposits.items, ...withdrawals.items]),
    depositCount: deposits.total,
    withdrawalCount: withdrawals.total,
    refresh: () => {
      deposits.refresh();
      withdrawals.refresh();
    },
  };
}
