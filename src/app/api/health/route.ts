import { store } from '../../../core/db.ts';
export const dynamic = 'force-dynamic';
export const GET = () => Response.json({ ok: !!store().get('SELECT 1 ok') });
