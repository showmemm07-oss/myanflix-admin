"use client";

import Link from "next/link";
import { format } from "date-fns";
import type { ColumnDef } from "@tanstack/react-table";
import { Eye } from "lucide-react";
import { RowActions } from "@/components/tables/RowActions";
import { Button } from "@/components/ui/button";
import { CodeRequestButtons, type CodeRequestReview } from "@/components/users/CodeRequestReview";
import type { TranslationShape } from "@/lib/i18n/translations";
import { formatLocalPhone } from "@/lib/phone";
import type { WithdrawalCodeRequest } from "@/types/user";

/** No column sorts: the server's order (longest wait first) runs over all pages. */
export function getCodeRequestColumns({
  t,
  onReview,
}: {
  t: TranslationShape;
  onReview: (review: CodeRequestReview) => void;
}): ColumnDef<WithdrawalCodeRequest>[] {
  const c = t.codeRequests.columns;
  return [
    {
      id: "customer",
      header: t.withdrawals.columns.customer,
      cell: ({ row: { original: { user } } }) => (
        <div className="flex max-w-56 flex-col">
          <span className="truncate text-sm font-medium">{user.displayName ?? user.username}</span>
          <span className="truncate text-xs tabular-nums text-muted-foreground">
            {formatLocalPhone(user.phone) ?? user.email ?? "—"}
          </span>
        </div>
      ),
    },
    {
      id: "contact",
      header: c.contact,
      cell: ({ row }) => (
        <p className="min-w-44 max-w-72 text-sm whitespace-normal wrap-anywhere">{row.original.contact ?? "—"}</p>
      ),
    },
    {
      id: "asked",
      header: c.asked,
      cell: ({ row }) => (
        <span className="text-sm tabular-nums text-muted-foreground">
          {format(new Date(row.original.createdAt), "d MMM yyyy, HH:mm")}
        </span>
      ),
    },
    {
      id: "actions",
      header: "",
      cell: ({ row: { original: request } }) => (
        <RowActions className="gap-2">
          <Button
            size="sm"
            variant="ghost"
            className="gap-1"
            render={<Link href={`/users/${request.user.id}`} />}
            nativeButton={false}
          >
            <Eye className="size-3.5" />
            {c.open}
          </Button>
          <CodeRequestButtons
            onAnswer={(answer) =>
              onReview({
                answer,
                request,
                customer: { name: request.user.displayName ?? request.user.username, phone: request.user.phone },
              })
            }
          />
        </RowActions>
      ),
    },
  ];
}
