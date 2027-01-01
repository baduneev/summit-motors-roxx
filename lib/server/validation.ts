import { z } from 'zod'
import { leadTypes, statuses } from './contracts'

const line = (max: number) => z.string().trim().max(max).regex(/^[^\x00-\x1f]*$/, 'Use one line')
const required = (max: number) => line(max).min(1, 'Required')
const paragraph = z.string().trim().max(3000).regex(/^[^\x00]*$/)
const slug = z.string().max(80).regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/, 'Use lowercase letters, numbers and hyphens')
const bookingFields = {
  showroom: line(160).optional().default(''),
  date: z.union([z.iso.date(), z.literal('')]).nullish(),
  time: z.union([z.iso.time({ precision: -1 }), z.literal('')]).nullish(),
}

export const lead = z.object({
  type: z.enum(leadTypes),
  name: required(120),
  phone: required(32).regex(/^\+?[\d(). -]+$/, 'Check your phone number')
    .refine(value => { const n = value.replace(/\D/g, '').length; return n >= 7 && n <= 15 }, 'Enter 7 to 15 digits'),
  email: z.union([z.email().max(254), z.literal('')]).optional().default(''),
  vehicle: z.union([slug, z.literal('')]).nullish(),
  message: paragraph.optional().default(''),
  ...bookingFields,
})

export const updateLead = z.object({
  id: z.uuid(), status: z.enum(statuses), revision: z.number().int().positive(), notes: paragraph, ...bookingFields,
})

const url = z.string().max(256).regex(/^\/(?:[\w-]+\/)*[\w-]+\.(?:jpe?g|png|webp|avif)$|^\/api\/images\/[\da-f-]{36}$/, 'Use a local image path')
export const stock = z.object({
  revision: z.number().int().nonnegative(),
  detail: z.object({
    slug, name: required(100), description: paragraph.min(1),
    images: z.array(url).min(1).max(20), interior: z.array(url).max(20),
    specs: z.record(required(80), required(300)),
    colors: z.array(required(80)).min(1).max(30),
    variants: z.array(z.object({ name: required(100), price: z.number().int().positive().max(999999999) })).min(1).max(50),
    safety: z.array(required(250)).max(40), seats: z.number().int().min(1).max(100),
    fuels: z.array(z.enum(['Diesel','Petrol','Electric'])).min(1),
    transmissions: z.array(z.enum(['Automatic','Manual'])).min(1),
    published: z.boolean(),
  }),
})
