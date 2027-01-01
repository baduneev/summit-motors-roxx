import { getVehicles } from '@/lib/server/db'
import { handle } from '@/lib/server/http'

export async function GET() {
  return handle(async () => Response.json(await getVehicles()))
}
