import type { ReactNode } from "react";
import { Building2 } from "lucide-react";

export function AuthShell({
  title,
  description,
  children,
}: {
  title: string;
  description: string;
  children: ReactNode;
}) {
  return (
    <main className="flex min-h-dvh items-center justify-center bg-stone-50 px-5 py-10">
      <div className="w-full max-w-md">
        <div className="rounded-3xl border border-stone-200 bg-white p-6 shadow-xl shadow-stone-900/5 sm:p-8">
          <div className="flex size-12 items-center justify-center rounded-2xl bg-orange-100 text-orange-700">
            <Building2 className="size-6" strokeWidth={2} />
          </div>
          <h1 className="mt-6 text-2xl font-bold tracking-tight text-zinc-900">
            {title}
          </h1>
          <p className="mt-2 text-sm leading-relaxed text-zinc-600">{description}</p>
          <div className="mt-7">{children}</div>
        </div>
      </div>
    </main>
  );
}
