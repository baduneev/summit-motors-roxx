import { randomUUID } from 'node:crypto'
import sharp from 'sharp'
import { db } from '@/lib/server/db'
import { requireAdmin } from '@/lib/server/admin'
import { handle, HttpError, readBytes } from '@/lib/server/http'

export async function POST(request: Request) {
  return handle(async () => {
    await requireAdmin(request)
    const input = await readBytes(request, 8 * 1024 * 1024)
    let image: Buffer
    try {
      const pipeline = sharp(input, { limitInputPixels: 24000000 })
      const meta = await pipeline.metadata()
      if (!['jpeg', 'png', 'webp'].includes(meta.format) || (meta.pages || 1) > 1) throw new Error()
      image = await pipeline.rotate().resize({ width: 2400, height: 2400, fit: 'inside', withoutEnlargement: true })
        .webp({ quality: 88 }).toBuffer()
    } catch {
      throw new HttpError(400, 'Upload a still JPEG, PNG or WebP up to 24 megapixels and 8 MB')
    }
    const id = randomUUID()
    await db('INSERT INTO vehicle_images(id,image) VALUES($1,$2)', [id, image])
    return Response.json({ path: '/api/images/' + id }, { status: 201 })
  })
}
