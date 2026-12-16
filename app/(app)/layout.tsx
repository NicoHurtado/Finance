import { Suspense } from "react"
import { Sidebar } from "@/components/nav/sidebar"
import { TopBar } from "@/components/nav/top-bar"
import { BottomNav } from "@/components/nav/bottom-nav"
import { QuickAddPanel } from "@/components/transactions/quick-add-sheet"
import { DataHydrator } from "@/components/data-hydrator"
import { PrefetchAccounts } from "@/components/nav/prefetch-accounts"
import {
  LocalSnapshot,
  StoreSeeder,
  type InitialData,
} from "@/components/store-seeder"
import { getSession } from "@/lib/session"
import {
  getAccountsForUser,
  getCategories,
  getSettingsForUser,
  getSubscriptionsForUser,
  getTransactionsForUser,
} from "@/lib/db/queries"

// The user's data is read on the server and streamed inside the same HTML
// response: the page shell (navigation, layout, skeletons) goes out right
// away, without waiting for the database, and the data follows in a Suspense
// boundary as soon as Mongo answers. Meanwhile the client shows the local copy
// of the last data seen on this device (LocalSnapshot). The client seeds its
// stores from this instead of firing a fetch waterfall after hydration.
// Returns null on any failure (e.g. DB unreachable); the client then falls
// back to the API routes and keeps retrying.
async function loadInitialData(uid: string): Promise<InitialData | null> {
  try {
    const [accounts, transactions, settings, categories, subscriptions] =
      await Promise.all([
        getAccountsForUser(uid),
        getTransactionsForUser(uid),
        getSettingsForUser(uid),
        getCategories(),
        getSubscriptionsForUser(uid),
      ])
    return { accounts, transactions, settings, categories, subscriptions }
  } catch {
    return null
  }
}

async function ServerData({ uid }: { uid: string | null }) {
  const data = uid ? await loadInitialData(uid) : null
  return <StoreSeeder data={data} />
}

export default async function AppLayout({
  children,
}: {
  children: React.ReactNode
}) {
  // Only verifies the cookie's signature: no database, no wait.
  const uid = (await getSession())?.uid ?? null

  return (
    <div className="flex min-h-screen">
      <Suspense fallback={null}>
        <ServerData uid={uid} />
      </Suspense>
      {uid && <LocalSnapshot uid={uid} />}
      <DataHydrator />
      <PrefetchAccounts />
      <Sidebar />
      <main className="relative min-w-0 flex-1 pt-[env(safe-area-inset-top)] pb-[calc(64px+env(safe-area-inset-bottom)+20px)] md:pt-0 md:pb-6">
        <TopBar />
        {children}
      </main>
      <BottomNav />
      <QuickAddPanel />
    </div>
  )
}
