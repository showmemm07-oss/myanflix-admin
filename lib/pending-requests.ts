export type RequestKind = "deposit" | "withdrawal";

/**
 * A customer's deposit or withdrawal that waits for staff: what the navbar
 * bell lists, and what pops up on every page when a new one arrives.
 */
export interface PendingRequest {
  kind: RequestKind;
  id: string;
  userName: string;
  amount: number;
  /** The payment method the customer chose, e.g. "Wave Pay". */
  method: string;
  createdAt: string;
}

const PAGES: Record<RequestKind, string> = { deposit: "/deposits", withdrawal: "/withdrawals" };

/** The page with every request of this kind that still waits. */
export function pendingHref(kind: RequestKind): string {
  return `${PAGES[kind]}?status=pending`;
}

/** The same page with this one request open. */
export function requestHref({ kind, id }: Pick<PendingRequest, "kind" | "id">): string {
  return `${PAGES[kind]}?${new URLSearchParams({ [kind]: id })}`;
}

const UUID = /^[\da-f]{8}(?:-[\da-f]{4}){3}-[\da-f]{12}$/i;

/** The request a `requestHref` address asks to open, if any. */
export function linkedRequestId(params: Pick<URLSearchParams, "get">, kind: RequestKind): string | null {
  const id = params.get(kind);
  return id && UUID.test(id) ? id : null;
}

export function newestFirst(requests: PendingRequest[]): PendingRequest[] {
  return [...requests].sort((a, b) => Date.parse(b.createdAt) - Date.parse(a.createdAt));
}

/**
 * Decides which requests of one kind still need a pop-up, so that each gets
 * exactly one. Normally its live message says so. A request made while the
 * connection was down never had one: it is found in the next list, because it
 * is newer than everything in the list before.
 */
export class RequestNews {
  private readonly announced = new Set<string>();
  /** Null until the first list is in. */
  private newestListed: number | null = null;

  /** For a live message: whether this request has not popped up yet. */
  isNew({ id }: PendingRequest): boolean {
    if (this.announced.has(id)) return false;
    this.announced.add(id);
    return true;
  }

  /**
   * For a fresh list: the requests in it that never popped up, oldest first.
   * The first list has none — it waited before the page was opened, and the
   * bell shows it.
   */
  missedIn(list: PendingRequest[]): PendingRequest[] {
    const since = this.newestListed;
    const requests = newestFirst(list).reverse();
    this.newestListed = Math.max(since ?? 0, ...requests.map(({ createdAt }) => Date.parse(createdAt)));
    if (since === null) return [];
    return requests.filter((request) => Date.parse(request.createdAt) > since && this.isNew(request));
  }
}
