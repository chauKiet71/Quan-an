import { LoadingLabel, Skeleton, SkeletonCard } from "@/components/ui/skeleton";

export default function MenuLoading() {
  return (
    <div className="mx-auto w-full max-w-2xl">
      <LoadingLabel text="Đang tải menu…" />
      <div className="flex items-center justify-between gap-3 border-b border-ink/10 px-4 py-3">
        <div className="space-y-2">
          <Skeleton className="h-3 w-20" />
          <Skeleton className="h-6 w-44" />
        </div>
        <Skeleton className="h-11 w-28" />
      </div>
      <div className="space-y-5 px-4 pt-4">
        <Skeleton className="h-48 rounded-[2rem]" />
        <Skeleton className="h-12" />
        <div className="flex gap-2 overflow-hidden">
          {[80, 96, 112, 88].map((w) => (
            <Skeleton key={w} className="h-10 shrink-0 rounded-full" style={{ width: w }} />
          ))}
        </div>
        <Skeleton className="h-7 w-32" />
        <div className="grid gap-3 sm:grid-cols-2">
          {Array.from({ length: 4 }, (_, i) => (
            <SkeletonCard key={i} className="flex gap-3">
              <Skeleton className="size-24 shrink-0" />
              <div className="flex-1 space-y-2 pt-1">
                <Skeleton className="h-4 w-3/4" />
                <Skeleton className="h-3 w-1/2" />
                <Skeleton className="mt-6 h-5 w-20" />
              </div>
            </SkeletonCard>
          ))}
        </div>
      </div>
    </div>
  );
}
