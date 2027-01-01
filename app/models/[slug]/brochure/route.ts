import { readFile } from 'node:fs/promises'
import path from 'node:path'
import sharp from 'sharp'
import { PDFDocument, StandardFonts, rgb, type PDFPage } from 'pdf-lib'
import { dealer, money } from '@/lib/catalog'
import { db, getVehicle } from '@/lib/server/db'
import { handle, HttpError } from '@/lib/server/http'

async function photograph(source: string) {
  const match = source.match(/^\/api\/images\/([a-f0-9-]{36})$/)
  if (match) {
    const [row] = await db<{ image: Uint8Array }>('SELECT image FROM vehicle_images WHERE id=$1', [match[1]])
    return row?.image
  }
  if (/^\/cars\/[a-z0-9-]+\.webp$/.test(source)) return readFile(path.join(process.cwd(), 'public', source))
}

export async function GET(_: Request, context: { params: Promise<{ slug: string }> }) {
  return handle(async () => {
    const v = await getVehicle((await context.params).slug)
    if (!v) throw new HttpError(404, 'Model unavailable')
    const pdf = await PDFDocument.create()
    const body = await pdf.embedFont(StandardFonts.Helvetica)
    const heading = await pdf.embedFont(StandardFonts.HelveticaBold)
    const ink = rgb(.06,.06,.06), red = rgb(.89,.09,.22), white = rgb(.97,.97,.96), grey = rgb(.34,.34,.34)
    const safe = (text: string) => text.replace(/[^\x20-\x7e\xa0-\xff–—’“”]/gu, ' ').replace(/\s+/g, ' ').trim()
    const short = (text: string) => safe(text).slice(0, 46)
    pdf.setTitle(v.name + ' | Vehicle guide')
    pdf.setAuthor(dealer.name)
    let page: PDFPage
    let y = 0
    const draw = (text: string, x: number, top: number, size = 10, font = body, color = ink) =>
      page.drawText(safe(text), { x, y: top, size, font, color })

    function newPage() {
      page = pdf.addPage([595,842])
      page.drawRectangle({ x:0, y:785, width:595, height:57, color:ink })
      page.drawRectangle({ x:34, y:809, width:25, height:8, color:red })
      draw(short(dealer.name).toUpperCase(), 69, 808, 11, heading, white)
      draw('VEHICLE GUIDE    /    ' + String(pdf.getPageCount()).padStart(2,'0'),434,808,10,heading,white)
      draw('Independent preview  /  AI illustrations  /  Demo prices only  /  Confirm local availability and equipment.',34,29,9,body,grey)
      y = 752
    }

    function write(text: string, size = 11, font = body, color = ink) {
      const lines: string[] = []
      let line = ''
      for (const char of safe(text)) {
        if (font.widthOfTextAtSize(line + char, size) > 525) {
          const space = line.lastIndexOf(' ')
          lines.push(space > 0 ? line.slice(0,space) : line)
          line = space > 0 ? line.slice(space + 1) : ''
        }
        line += char
      }
      lines.push(line)
      for (const text of lines) {
        if (y < 65) newPage()
        draw(text,34,y,size,font,color)
        y -= size * 1.5
      }
    }
    function section(label: string) {
      if (y < 123) newPage()
      y -= 17
      write(label, 15, heading)
      y -= 1
    }

    newPage()
    const source = await photograph(v.images[0]).catch(() => undefined)
    if (source) {
      const photo = await pdf.embedJpg(await sharp(source).resize(1054,590).jpeg({ quality: 88 }).toBuffer())
      page!.drawImage(photo, { x:34, y:465, width:527, height:295 })
      y = 421
    }
    write(v.name, 31, heading)
    write([v.fuels.join(' / '), v.transmissions.join(' / '), v.seats + ' seats'].join('     /     '), 11, heading, red)
    y -= 7
    write(v.description)
    section('Variants and demo prices')
    for (const trim of v.variants) write(trim.name + '    —    ' + money(trim.price))
    section('Example colours')
    write(v.colors.join('   /   '))
    newPage()
    write(short(v.name) + '   /   Specifications', 19, heading)
    write('Equipment varies by trim. The figures below are representative and may differ by market.', 10, body, grey)
    const reference = ({'thar-roxx':'2024 AX7L diesel automatic','scorpio-n':'Z8L diesel automatic','xuv700':'AX7L petrol automatic'} as Record<string, string>)[v.slug]
    if (reference) write('Reference model   /   ' + reference, 10, heading)
    y -= 18
    for (const [name, value] of Object.entries(v.specs)) {
      write(name + '    —    ' + value, 12)
      y -= 5
    }
    if (v.safety.length) {
      section('Safety highlights')
      for (const feature of v.safety) write(feature)
    }
    if (v.interior.length) {
      const image = await photograph(v.interior[0]).catch(() => undefined)
      if (image) {
        if (y < 355) newPage()
        y -= 280
        const photo = await pdf.embedJpg(await sharp(image).resize(1054,530).jpeg({ quality: 88 }).toBuffer())
        page!.drawImage(photo,{ x:34, y, width:527, height:265 })
        y -= 16
      }
    }
    if (dealer.phone || dealer.address) {
      section(dealer.name)
      write([dealer.address, dealer.phone].filter(Boolean).join('   /   '))
    }
    return new Response(new Uint8Array(await pdf.save()), { headers: {
      'Content-Type': 'application/pdf',
      'Content-Disposition': 'attachment; filename="' + v.slug + '-guide.pdf"',
    } })
  })
}
