"use client";

export default function MapLoading() {
    return (
        <div className="fixed inset-0 z-[var(--z-loading)] bg-black">
            <div className="absolute inset-0 opacity-60 bg-[radial-gradient(circle_at_center,rgba(255,204,0,0.12),transparent_55%)]" />
            <div className="absolute inset-0 hidden md:block">
                <div className="absolute right-2 top-2 bottom-2 w-[33vw] min-w-[320px] overflow-hidden rounded-lg border border-white/20 bg-[#f5f0e8]/85 shadow-[-16px_0_48px_rgba(0,0,0,0.32)]">
                    <div className="h-[25vh] min-h-[140px] border-b border-black/10 bg-[linear-gradient(100deg,rgba(255,255,255,0.05)_20%,rgba(255,255,255,0.2)_50%,rgba(255,255,255,0.05)_80%)] bg-[length:200%_100%] [animation:glass-shimmer_1.3s_linear_infinite]" />
                    <div className="h-full overflow-hidden p-5">
                        <div className="mb-3 border-b border-black/10 pb-3">
                            <div className="mb-2 h-6 w-44 rounded bg-black/20" />
                            <div className="h-3 w-60 rounded bg-black/15" />
                        </div>

                        <div className="mb-4 rounded-2xl border border-black/10 bg-black/8 p-4">
                            <div className="mb-3 flex items-center gap-3">
                                <div className="h-8 w-8 rounded-lg bg-black/15" />
                                <div className="h-7 w-16 rounded bg-black/20" />
                            </div>
                            <div className="mb-3 h-3 w-4/5 rounded bg-black/15" />
                            <div className="grid grid-cols-2 gap-3">
                                <div className="h-7 rounded bg-black/12" />
                                <div className="h-7 rounded bg-black/12" />
                                <div className="h-7 rounded bg-black/12" />
                                <div className="h-7 rounded bg-black/12" />
                            </div>
                        </div>

                        <div className="mb-4 rounded-xl border border-black/10 bg-black/8 p-4">
                            <div className="mb-2 h-2 w-24 rounded bg-black/20" />
                            <div className="h-3 w-full rounded bg-black/12" />
                        </div>

                        <div className="mb-2 h-2 w-20 rounded bg-black/20" />
                        <div className="mb-3 flex gap-2">
                            <div className="h-20 flex-1 rounded-xl border border-black/10 bg-black/8" />
                            <div className="h-20 flex-1 rounded-xl border border-black/10 bg-black/8" />
                            <div className="h-20 flex-1 rounded-xl border border-black/10 bg-black/8" />
                        </div>

                        <div className="mb-2 h-2 w-24 rounded bg-black/20" />
                        <div className="flex gap-2">
                            <div className="h-20 flex-1 rounded-xl border border-black/10 bg-black/8" />
                            <div className="h-20 flex-1 rounded-xl border border-black/10 bg-black/8" />
                            <div className="h-20 flex-1 rounded-xl border border-black/10 bg-black/8" />
                        </div>
                    </div>
                </div>
            </div>
            <div className="absolute inset-0 md:hidden">
                <div className="absolute inset-x-0 bottom-0 h-[40vh] overflow-hidden rounded-t-lg border border-white/20 bg-[#f5f0e8]/85 shadow-[0_-12px_40px_rgba(0,0,0,0.35)]">
                    <div className="h-7 border-b border-black/10 bg-black/5" />
                    <div className="h-[22vh] min-h-[108px] border-b border-black/10 bg-[linear-gradient(100deg,rgba(255,255,255,0.05)_20%,rgba(255,255,255,0.2)_50%,rgba(255,255,255,0.05)_80%)] bg-[length:200%_100%] [animation:glass-shimmer_1.3s_linear_infinite]" />
                    <div className="h-full overflow-hidden p-4">
                        <div className="mb-3 border-b border-black/10 pb-3">
                            <div className="mb-2 h-5 w-40 rounded bg-black/20" />
                            <div className="h-3 w-56 rounded bg-black/15" />
                        </div>
                        <div className="mb-3 rounded-2xl border border-black/10 bg-black/8 p-3">
                            <div className="mb-2 flex items-center gap-2">
                                <div className="h-7 w-7 rounded-lg bg-black/15" />
                                <div className="h-6 w-14 rounded bg-black/20" />
                            </div>
                            <div className="mb-2 h-3 w-4/5 rounded bg-black/15" />
                            <div className="grid grid-cols-2 gap-2">
                                <div className="h-6 rounded bg-black/12" />
                                <div className="h-6 rounded bg-black/12" />
                                <div className="h-6 rounded bg-black/12" />
                                <div className="h-6 rounded bg-black/12" />
                            </div>
                        </div>
                        <div className="mb-2 h-2 w-20 rounded bg-black/20" />
                        <div className="flex gap-2">
                            <div className="h-16 flex-1 rounded-xl border border-black/10 bg-black/8" />
                            <div className="h-16 flex-1 rounded-xl border border-black/10 bg-black/8" />
                            <div className="h-16 flex-1 rounded-xl border border-black/10 bg-black/8" />
                        </div>
                    </div>
                </div>
            </div>
        </div>
    );
}
