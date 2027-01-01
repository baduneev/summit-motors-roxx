import Dashboard from './Dashboard'
import { configured, signedIn } from '@/lib/server/admin'

export const metadata = {
  title: 'Dealership desk',
  robots: { index: false, follow: false },
}

export const dynamic = 'force-dynamic'

export default async function AdminPage() {
  return <Dashboard enabled={configured} initial={await signedIn()} />
}
