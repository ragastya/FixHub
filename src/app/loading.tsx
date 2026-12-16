export default function Loading() {
  return (
    <div className="flex min-h-[65vh] flex-col items-center justify-center gap-4 px-4">
      <div className="relative h-12 w-12">
        <div className="absolute inset-0 rounded-full border-2 border-slate-800" />
        <div className="absolute inset-0 animate-spin rounded-full border-2 border-transparent border-t-emerald-400 border-r-cyan-400" />
      </div>
      <div className="text-center space-y-1">
        <p className="text-sm font-semibold text-slate-200">Memuat halaman...</p>
        <p className="text-xs text-slate-500">Menyinkronkan data FixHub</p>
      </div>
    </div>
  );
}
