import { currentUser, route } from '@/lib/http.ts'

export const GET = route(async () => ({ user: await currentUser() }))
