import { LoadingLabel, Skeleton, SkeletonCard } from "@/components/ui/skeleton";

export default function BillLoading() {
  return (
    <div className="min-h-dvh">
      <LoadingLabel text="Đang tải hóa đơn…" />
      <div className="border-b border-ink/10 px-4 py-3">
        <div className="mx-auto flex max-w-2xl items-center gap-3">
          <Skeleton className="size-11" />
          <div className="flex-1 space-y-2">
            <Skeleton className="h-6 w-40" />
            <Skeleton className="h-3 w-24" />
          </div>
        </div>
      </div>
      <div className="mx-auto max-w-2xl space-y-4 px-4 pt-4">
        <div className="grid grid-cols-3 gap-2">
          {[0, 1, 2].map((i) => (
            <Skeleton key={i} className="h-16" />
          ))}
        </div>
        {[0, 1].map((r) => (
          <SkeletonCard key={r} className="space-y-3 p-4">
            <Skeleton className="h-5 w-20" />
            {[0, 1].map((i) => (
              <div key={i} className="flex gap-3">
                <Skeleton className="size-8 shrink-0" />
                <div className="flex-1 space-y-2">
                  <Skeleton className="h-4 w-2/3" />
                  <Skeleton className="h-5 w-28 rounded-full" />
                </div>
              </div>
            ))}
          </SkeletonCard>
        ))}
      </div>
    </div>
  );
}
