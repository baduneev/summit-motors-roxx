import { randomUUID } from 'node:crypto'
import { db, getVehicle } from '@/lib/server/db'
import { readJSON, handle, HttpError, limit } from '@/lib/server/http'
import { lead } from '@/lib/server/validation'

export async function POST(request: Request) {
  return handle(async () => {
    const data = lead.parse(await readJSON(request))
    await limit(request, 'lead')
    const { name, phone, email, vehicle, type, showroom, date, time, message } = data
    if (type === 'test-drive') {
      if (!vehicle || !email || !showroom || !date || !time)
        throw new HttpError(400, 'Choose a vehicle, showroom, date and time and include your email')
      if (Date.parse(`${date}T${time}:00+05:45`) <= Date.now())
        throw new HttpError(400, 'Choose a future appointment in Nepal time')
    }
    if (vehicle && !await getVehicle(vehicle)) throw new HttpError(400, 'Please choose a listed vehicle')
    const id = randomUUID()
    await db(`INSERT INTO leads(id,type,name,phone,email,vehicle,showroom,date,time,message)
      VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10)`,
      [id, type, name, phone, email, vehicle || null, showroom, date || null, time || null, message])
    return Response.json({ ok: true, id }, { status: 201 })
  })
}
