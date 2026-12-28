"use client";

import { useState } from "react";
import { format } from "date-fns";
import { KeyRound, RotateCcw } from "lucide-react";
import { DashboardCard } from "@/components/cards/DashboardCard";
import { Button } from "@/components/ui/button";
import {
  CodeRequestButtons,
  CodeRequestReviewDialog,
  type CodeRequestReview,
} from "@/components/users/CodeRequestReview";
import { useCodeRequestsChanged } from "@/hooks/use-code-requests";
import { useAsyncData } from "@/lib/hooks/use-async-data";
import { useLanguage } from "@/lib/context/language-context";
import type { TranslationShape } from "@/lib/i18n/translations";
import { userService } from "@/services/api/userService";
import type { AppUser, WithdrawalCodeStatus } from "@/types/user";

function statusText(t: TranslationShape, status: WithdrawalCodeStatus): string {
  if (status.request) return t.withdrawalCode.asked(format(new Date(status.request.createdAt), "d MMM yyyy"));
  if (status.lockedUntil) return t.withdrawalCode.locked(format(new Date(status.lockedUntil), "HH:mm"));
  if (status.hasCode) return t.withdrawalCode.set;
  if (status.removedByStaffAt) {
    return t.withdrawalCode.removed(format(new Date(status.removedByStaffAt), "d MMM yyyy"));
  }
  return t.withdrawalCode.notSet;
}

/**
 * Whether a customer has a withdrawal code, and Accept and Reject while their
 * request for a new one waits. Loads on its own because the route needs
 * USERS.WITHDRAWAL_CODE_RESET, which most staff do not have.
 */
export function WithdrawalCodeCard({ user }: { user: AppUser }) {
  const { t } = useLanguage();
  const { data: status, error, refetch } = useAsyncData(() => userService.getWithdrawalCodeStatus(user.id), [user.id]);
  useCodeRequestsChanged(refetch);
  const [review, setReview] = useState<CodeRequestReview | null>(null);
  const [open, setOpen] = useState(false);

  const request = status?.request;
  const pinnedButton = "h-7 px-2 text-xs";
  const buttons = error ? (
    <Button size="sm" variant="outline" className={`gap-1 ${pinnedButton}`} onClick={refetch}>
      <RotateCcw className="size-3.5" />
      {t.common.retry}
    </Button>
  ) : request ? (
    <CodeRequestButtons
      className={pinnedButton}
      onAnswer={(answer) => {
        setReview({ answer, request, customer: user });
        setOpen(true);
      }}
    />
  ) : null;

  return (
    <div className="relative">
      <DashboardCard
        title={t.withdrawalCode.cardTitle}
        value={error ? t.withdrawalCode.loadError : status ? statusText(t, status) : "…"}
        icon={KeyRound}
        iconClassName={request ? "bg-warning/15 text-warning" : undefined}
        // The same room for pinned buttons as the balance card.
        className={buttons ? "h-full pb-9" : "h-full"}
      />
      {buttons && <div className="absolute bottom-3 left-5 flex gap-1.5">{buttons}</div>}

      <CodeRequestReviewDialog review={review} open={open} onOpenChange={setOpen} onChanged={refetch} />
    </div>
  );
}
