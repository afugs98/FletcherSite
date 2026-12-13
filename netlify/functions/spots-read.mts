import type { Config, Context } from '@netlify/functions'
import { openStore } from '../lib/store.ts'

export default async (_req: Request, context: Context) =>
  Response.json({ spots: await openStore(context).visible() }, { headers: { 'Cache-Control': 'no-store' } })

export const config: Config = { path: '/api/spots', method: 'GET' }
