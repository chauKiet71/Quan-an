import { LoadingLabel, Skeleton, SkeletonCard } from "@/components/ui/skeleton";

/** Hiện ngay khi chuyển trang trong khu chủ quán (header + menu bên vẫn giữ nguyên). */
export default function OwnerLoading() {
  return (
    <div className="space-y-5">
      <LoadingLabel />
      <div className="space-y-2">
        <Skeleton className="h-8 w-48" />
        <Skeleton className="h-4 w-80 max-w-full" />
      </div>
      <div className="grid gap-5 lg:grid-cols-3">
        {[0, 1, 2].map((c) => (
          <div key={c} className="space-y-3">
            <Skeleton className="h-11" />
            <SkeletonCard className="space-y-3 p-4">
              <Skeleton className="h-5 w-1/2" />
              <Skeleton className="h-4 w-3/4" />
              <Skeleton className="h-4 w-2/3" />
            </SkeletonCard>
          </div>
        ))}
      </div>
    </div>
  );
}
