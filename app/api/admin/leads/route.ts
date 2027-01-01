import { z } from 'zod'
import { requireAdmin } from '@/lib/server/admin'
import { db } from '@/lib/server/db'
import { updateLead } from '@/lib/server/validation'
import { statuses, pageSize, type Lead } from '@/lib/server/contracts'
import { handle, HttpError, readJSON } from '@/lib/server/http'

const columns = ['id','created_at','type','status','name','phone','email','vehicle','showroom','date','time','message','notes'] as const
function csvCell(value: unknown) {
  const text = value instanceof Date ? value.toISOString() : String(value ?? '')
  const prefix = /^\s*[=+@\-\t\r\n]/.test(text) ? "'" : ''
  return '"' + prefix + text.replaceAll('"', '""') + '"'
}

export async function GET(request: Request) {
  return handle(async () => {
    await requireAdmin(request)
    const params = new URL(request.url).searchParams
    const drives = params.get('drives') === '1'
    const status = params.get('status') || ''
    if (status) z.enum(statuses).parse(status)
    const q = (params.get('q') || '').slice(0, 120)
    const offset = z.coerce.number().int().min(0).max(100000000).parse(params.get('offset') || 0)
    const sql = `SELECT id,created_at,type,status,name,phone,email,vehicle,showroom,
      to_char(date,'YYYY-MM-DD') AS date, to_char(time,'HH24:MI') AS time, message,notes,revision FROM leads
      WHERE ($1::boolean=false OR type='test-drive') AND ($2='' OR status=$2)
      AND ($3='' OR strpos(lower(concat_ws(' ',name,phone,email,vehicle)), lower($3))>0)
      ORDER BY created_at DESC, id LIMIT $4 OFFSET $5`
    const list = (count: number, at: number) => db<Lead>(sql, [drives, status, q, count, at])
    if (params.get('format') === 'csv') {
      let index = 0
      const encoder = new TextEncoder()
      const stream = new ReadableStream({
        start(controller) { controller.enqueue(encoder.encode('\uFEFF' + columns.join(',') + '\r\n')) },
        async pull(controller) {
          const rows = await list(250, index)
          const lines = rows.map(row => columns.map(k => csvCell(row[k])).join(',') + '\r\n')
          controller.enqueue(encoder.encode(lines.join('')))
          index += rows.length
          if (rows.length < 250) controller.close()
        },
      })
      return new Response(stream, { headers: {
        'Content-Type': 'text/csv; charset=utf-8',
        'Content-Disposition': 'attachment; filename="enquiries.csv"',
        'X-Content-Type-Options': 'nosniff',
      } })
    }
    const rows = await list(pageSize + 1, offset)
    return Response.json({ rows: rows.slice(0, pageSize), more: rows.length > pageSize })
  })
}

export async function PATCH(request: Request) {
  return handle(async () => {
    await requireAdmin(request)
    const { id, status, showroom, date, time, notes, revision } = updateLead.parse(await readJSON(request))
    const [saved] = await db(`UPDATE leads SET status=$2,
      showroom=CASE WHEN type='test-drive' THEN $3 ELSE showroom END,
      date=CASE WHEN type='test-drive' THEN $4::date ELSE date END,
      time=CASE WHEN type='test-drive' THEN $5::time ELSE time END,
      notes=$6, revision=revision+1, updated_at=now()
      WHERE id=$1 AND revision=$7 AND (type<>'test-drive' OR ($3<>'' AND $4::date IS NOT NULL AND $5::time IS NOT NULL))
      RETURNING revision`, [id, status, showroom, date || null, time || null, notes, revision])
    if (!saved) throw new HttpError(409, 'Reload this enquiry and check the appointment details')
    return Response.json(saved)
  })
}
