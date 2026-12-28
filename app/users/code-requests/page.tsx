"use client";

import { useState } from "react";
import { KeyRound } from "lucide-react";
import { EmptyState } from "@/components/shared/EmptyState";
import { ErrorState } from "@/components/shared/ErrorState";
import { PageHeader } from "@/components/shared/PageHeader";
import { RequirePermission } from "@/components/shared/RequirePermission";
import { DataTable } from "@/components/tables/DataTable";
import { ServerPagination } from "@/components/tables/ServerPagination";
import { CodeRequestReviewDialog, type CodeRequestReview } from "@/components/users/CodeRequestReview";
import { getCodeRequestColumns } from "@/components/users/codeRequestColumns";
import { useCodeRequestsChanged } from "@/hooks/use-code-requests";
import { useLanguage } from "@/lib/context/language-context";
import { useAsyncData } from "@/lib/hooks/use-async-data";
import { useClampPage } from "@/lib/hooks/use-clamp-page";
import { userService } from "@/services/api/userService";

const PAGE_LIMIT = 25;

function CodeRequestsContent() {
  const { t } = useLanguage();
  const c = t.codeRequests;
  const [page, setPage] = useState(1);
  const { data, isLoading, isInitialLoading, error, refetch } = useAsyncData(
    () => userService.getWithdrawalCodeRequests({ page, limit: PAGE_LIMIT }),
    [page],
  );
  useCodeRequestsChanged(refetch);
  useClampPage({
    page,
    pageSize: PAGE_LIMIT,
    rowCount: data?.items.length,
    total: data?.total,
    isLoading,
    onPageChange: setPage,
  });

  const [review, setReview] = useState<CodeRequestReview | null>(null);
  const [reviewOpen, setReviewOpen] = useState(false);
  const openReview = (next: CodeRequestReview) => {
    setReview(next);
    setReviewOpen(true);
  };

  if (error) return <ErrorState description={c.loadError} onRetry={refetch} />;
  if (data?.total === 0) {
    return <EmptyState icon={KeyRound} title={c.empty.title} description={c.empty.description} />;
  }

  return (
    <div>
      <DataTable
        columns={getCodeRequestColumns({ t, onReview: openReview })}
        data={data?.items ?? []}
        isLoading={isInitialLoading}
        pageSize={PAGE_LIMIT}
        manualPagination
      />
      {data && <ServerPagination page={page} pageSize={PAGE_LIMIT} total={data.total} onPageChange={setPage} />}

      <CodeRequestReviewDialog review={review} open={reviewOpen} onOpenChange={setReviewOpen} onChanged={refetch} />
    </div>
  );
}

/** Customers who forgot their withdrawal code and ask for a new one. */
export default function CodeRequestsPage() {
  const { t } = useLanguage();
  const { title, description } = t.codeRequests;
  return (
    <RequirePermission permission="USERS.WITHDRAWAL_CODE_RESET" title={title} description={description}>
      <PageHeader title={title} description={description} />
      <CodeRequestsContent />
    </RequirePermission>
  );
}
