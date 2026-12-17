export default function Loading() {
  return (
    <div className="w-full font-bengali">
      <div className="space-y-5 animate-pulse">
        {/* Top bar skeleton */}
        <div className="flex items-center justify-between gap-4">
          <div className="space-y-2">
            <div className="h-7 w-48 rounded-xl bg-[#ebe3d3]" />
            <div className="h-3.5 w-32 rounded-lg bg-[#f1eadc]" />
          </div>
          <div className="h-10 w-32 rounded-xl bg-[#ebe3d3]" />
        </div>

        {/* Stat cards skeleton */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
          {[1, 2, 3, 4].map((i) => (
            <div
              key={i}
              className="h-28 rounded-2xl bg-white/80 border border-[#e8dfd0] p-4 flex flex-col justify-between"
            >
              <div className="h-3.5 w-24 rounded-md bg-[#efe8da]" />
              <div className="h-7 w-32 rounded-lg bg-[#e6dcc8]" />
            </div>
          ))}
        </div>

        {/* Main content skeleton */}
        <div className="rounded-2xl bg-white/80 border border-[#e8dfd0] p-5 space-y-4">
          <div className="h-5 w-40 rounded-lg bg-[#e6dcc8]" />
          <div className="space-y-3">
            {[1, 2, 3, 4, 5].map((row) => (
              <div key={row} className="h-12 w-full rounded-xl bg-[#f5f0e6]" />
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
