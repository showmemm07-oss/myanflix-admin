import assert from "node:assert/strict";
import { createRequire } from "node:module";
import { test } from "node:test";
import type { PendingRequest, RequestKind } from "./pending-requests";

const { linkedRequestId, newestFirst, pendingHref, requestHref, RequestNews } =
  createRequire(import.meta.url)("./pending-requests.ts") as typeof import("./pending-requests");

/** A request made `minute` minutes after 10:00. */
const request = (minute: number, kind: RequestKind = "withdrawal"): PendingRequest => ({
  kind,
  id: `00000000-0000-4000-8000-${String(minute).padStart(12, "0")}`,
  userName: "Customer",
  amount: 500,
  method: "Wave Pay",
  createdAt: new Date(Date.UTC(2026, 11, 30, 10, minute)).toISOString(),
});
const minutes = (requests: PendingRequest[]) => requests.map(({ createdAt }) => new Date(createdAt).getUTCMinutes());

test("a live request pops up once, also when the next list has it", () => {
  const news = new RequestNews();
  news.missedIn([request(1)]);
  assert.equal(news.isNew(request(2)), true);
  assert.equal(news.isNew(request(2)), false);
  assert.deepEqual(news.missedIn([request(2), request(1)]), []);
});

test("what waited before the page was opened does not pop up", () => {
  const news = new RequestNews();
  assert.deepEqual(news.missedIn([request(3), request(2), request(1)]), []);
  assert.deepEqual(news.missedIn([request(3), request(2), request(1)]), []);
});

test("requests made while the connection was down pop up once, oldest first", () => {
  for (const before of [[], [request(1)]]) {
    const news = new RequestNews();
    news.missedIn(before);
    const list = [request(4), request(3), ...before];
    assert.deepEqual(minutes(news.missedIn(list)), [3, 4]);
    assert.deepEqual(news.missedIn(list), []);
  }
});

test("a missed request still pops up when a newer live one comes before the next list", () => {
  const news = new RequestNews();
  news.missedIn([request(1)]);
  assert.equal(news.isNew(request(3)), true);
  assert.deepEqual(minutes(news.missedIn([request(3), request(2), request(1)])), [2]);
});

test("an older request that moves up into the short list is not new", () => {
  const news = new RequestNews();
  news.missedIn([request(5), request(4)]);
  assert.deepEqual(news.missedIn([request(4), request(3)]), []);
  assert.deepEqual(news.missedIn([request(3), request(2)]), []);
});

test("the bell lists both kinds together, newest first", () => {
  const list = [request(1, "deposit"), request(4, "deposit"), request(3), request(2)];
  assert.deepEqual(minutes(newestFirst(list)), [4, 3, 2, 1]);
  assert.deepEqual(minutes(list), [1, 4, 3, 2]);
});

test("a notification opens its own request on its own page", () => {
  assert.equal(pendingHref("deposit"), "/deposits?status=pending");
  assert.equal(pendingHref("withdrawal"), "/withdrawals?status=pending");
  for (const [kind, page, other] of [["deposit", "/deposits", "withdrawal"], ["withdrawal", "/withdrawals", "deposit"]] as const) {
    const { pathname, searchParams } = new URL(requestHref(request(1, kind)), "http://admin");
    assert.equal(pathname, page);
    assert.equal(linkedRequestId(searchParams, kind), request(1).id);
    assert.equal(linkedRequestId(searchParams, other), null);
  }
  for (const id of ["", "1", "../users", `${request(1).id}/approve`]) {
    assert.equal(linkedRequestId(new URLSearchParams({ withdrawal: id }), "withdrawal"), null);
  }
});
