import type { Vehicle } from '@/lib/catalog'

export const statuses = ['New', 'Contacted', 'Confirmed', 'Completed', 'Closed', 'Cancelled'] as const
export const leadTypes = ['test-drive', 'callback', 'quote', 'enquiry'] as const
export const labels = { 'test-drive': 'Test drive', callback: 'Callback', quote: 'Quotation', enquiry: 'Enquiry' }
export const pageSize = 25

export type Lead = {
  id: string
  type: typeof leadTypes[number]
  name: string
  phone: string
  email: string
  vehicle: string | null
  showroom: string
  date: string | null
  time: string | null
  message: string
  status: typeof statuses[number]
  notes: string
  revision: number
  created_at: string
}
export type Stock = { detail: Vehicle; revision: number }
