import Link from "next/link";
import { Suspense } from "react";
import { Logo } from "@/components/ui";
import { requireCaregiver } from "@/server/auth/session";
import { logout } from "../(auth)/actions";

async function Account() {
  const caregiver = await requireCaregiver();
  return (
    <form action={logout} className="flex items-center gap-3 text-sm">
      <span className="hidden text-ink-soft sm:inline">{caregiver.email}</span>
      <button className="rounded-full border border-line bg-card px-3 py-1.5 font-semibold hover:border-moss">Log out</button>
    </form>
  );
}

export default function DashboardLayout({ children }: LayoutProps<"/dashboard">) {
  return (
    <>
      <header className="border-b border-line bg-card/80">
        <div className="mx-auto flex w-full max-w-5xl flex-wrap items-center gap-x-6 gap-y-2 px-4 py-3">
          <Link href="/dashboard" className="text-lg">
            <Logo />
          </Link>
          <nav aria-label="Caregiver area" className="flex flex-1 gap-4 text-sm font-semibold text-ink-soft">
            <Link className="hover:text-ink" href="/dashboard">
              Children
            </Link>
            <Link className="hover:text-ink" href="/library">
              Library
            </Link>
            <Link className="hover:text-ink" href="/dashboard/account">
              Account &amp; data
            </Link>
          </nav>
          <Suspense fallback={<span className="h-8 w-24 rounded-full bg-line/60" />}>
            <Account />
          </Suspense>
        </div>
      </header>
      <main className="mx-auto w-full max-w-5xl flex-1 px-4 py-8">{children}</main>
    </>
  );
}
