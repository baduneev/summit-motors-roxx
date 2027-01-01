import { getVehicle } from '@/lib/server/db'
import { handle, HttpError } from '@/lib/server/http'

export async function GET(_: Request, context: { params: Promise<{ slug: string }> }) {
  return handle(async () => {
    const car = await getVehicle((await context.params).slug)
    if (!car) throw new HttpError(404, 'Vehicle not found')
    return Response.json(car)
  })
}
