"use client";

import { useState } from "react";
import { format } from "date-fns";
import { AlertTriangle, Check, Loader2, X } from "lucide-react";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { useLanguage } from "@/lib/context/language-context";
import { formatLocalPhone } from "@/lib/phone";
import { cn } from "@/lib/utils";
import { ApiError } from "@/services/api/apiClient";
import { userService } from "@/services/api/userService";
import type { WithdrawalCodeRequest } from "@/types/user";
import { toast } from "sonner";

type Answer = "accept" | "reject";

/** The request staff are about to answer, and how. */
export interface CodeRequestReview {
  answer: Answer;
  request: Pick<WithdrawalCodeRequest, "id" | "createdAt" | "contact">;
  customer: { name: string; phone: string | null };
}

/** The same two buttons as on a withdrawal. */
export function CodeRequestButtons({
  onAnswer,
  className,
}: {
  onAnswer: (answer: Answer) => void;
  className?: string;
}) {
  const { t } = useLanguage();
  return (
    <>
      <Button size="sm" variant="outline" className={cn("gap-1", className)} onClick={() => onAnswer("accept")}>
        <Check className="size-3.5 text-success" />
        {t.codeRequests.accept.button}
      </Button>
      <Button size="sm" variant="outline" className={cn("gap-1", className)} onClick={() => onAnswer("reject")}>
        <X className="size-3.5 text-destructive" />
        {t.codeRequests.reject.button}
      </Button>
    </>
  );
}

function ReviewForm({
  review: { answer, request, customer },
  onClose,
  onChanged,
}: {
  review: CodeRequestReview;
  onClose: () => void;
  onChanged: () => void;
}) {
  const { t } = useLanguage();
  const text = t.codeRequests[answer];
  const check = t.codeRequests.check;
  const phone = formatLocalPhone(customer.phone);
  const accepting = answer === "accept";
  const [reason, setReason] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const submit = async () => {
    setError(null);
    setSaving(true);
    try {
      if (accepting) await userService.acceptWithdrawalCodeRequest(request.id, reason.trim());
      else await userService.rejectWithdrawalCodeRequest(request.id);
      toast.success(text.doneToast, { description: text.doneDescription(customer.name) });
      onClose();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : t.common.somethingWentWrong);
    } finally {
      setSaving(false);
      // Also after an error: someone else may have answered first.
      onChanged();
    }
  };

  return (
    <>
      <DialogHeader>
        <DialogTitle>{text.title}</DialogTitle>
        <DialogDescription>{text.description(customer.name)}</DialogDescription>
      </DialogHeader>

      {error && (
        <Alert variant="destructive">
          <AlertDescription>{error}</AlertDescription>
        </Alert>
      )}

      {accepting && (
        <div className="flex flex-col gap-3">
          <div className="flex flex-col gap-1 text-sm">
            <p>{check.askedAt(format(new Date(request.createdAt), "d MMM yyyy, HH:mm"))}</p>
            {request.contact && <p className="wrap-anywhere">{check.askedContact(request.contact)}</p>}
          </div>

          <div className="flex items-start gap-2 rounded-lg border border-warning/25 bg-warning/10 px-2.5 py-2 text-xs">
            <AlertTriangle className="size-3.5 shrink-0 translate-y-0.5 text-warning" />
            <div className="flex flex-col gap-1">
              <p className="font-semibold text-warning">{check.title}</p>
              <ul className="flex list-disc flex-col gap-1 pl-4">
                {phone && <li>{check.call(phone)}</li>}
                <li>{check.receipt}</li>
                {request.contact && <li>{check.contact}</li>}
              </ul>
              <p>{check.weak}</p>
            </div>
          </div>

          <div className="flex flex-col gap-1.5">
            <Label htmlFor="code-request-reason">{check.reasonLabel}</Label>
            <Textarea
              id="code-request-reason"
              value={reason}
              onChange={(e) => setReason(e.target.value)}
              rows={3}
              maxLength={500}
              disabled={saving}
            />
            <p className="text-[11px] text-muted-foreground">{check.reasonNote}</p>
          </div>
        </div>
      )}

      <DialogFooter>
        <Button variant="outline" onClick={onClose} disabled={saving}>
          {t.common.cancel}
        </Button>
        <Button
          variant={accepting ? "default" : "destructive"}
          onClick={submit}
          disabled={saving || (accepting && !reason.trim())}
        >
          {saving && <Loader2 className="size-4 animate-spin" />}
          {text.button}
        </Button>
      </DialogFooter>
    </>
  );
}

/** The window behind those buttons; it keeps `review` on screen while it fades out. */
export function CodeRequestReviewDialog({
  review,
  open,
  onOpenChange,
  onChanged,
}: {
  review: CodeRequestReview | null;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onChanged: () => void;
}) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent>
        {review && <ReviewForm review={review} onClose={() => onOpenChange(false)} onChanged={onChanged} />}
      </DialogContent>
    </Dialog>
  );
}
