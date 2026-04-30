export default function Loading() {
  return (
    <div className="p-8 max-w-7xl mx-auto">
      <div className="h-8 bg-muted animate-pulse rounded mb-8" />
      <div className="space-y-4">
        {[1, 2, 3].map((i) => (
          <div key={i} className="h-40 bg-muted animate-pulse rounded" />
        ))}
      </div>
    </div>
  )
}
