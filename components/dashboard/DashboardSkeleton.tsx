export default function DashboardSkeleton() {
  return (
    <div className="animate-pulse space-y-5 p-4 sm:p-6 lg:p-8" role="status" aria-label="Loading your dashboard">
      <div className="h-10 w-56 rounded-lg bg-panel" />
      <div className="h-36 rounded-xl bg-panel" />
      <div className="h-[460px] rounded-xl bg-panel" />
    </div>
  );
}
