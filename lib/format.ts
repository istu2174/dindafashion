export const rupiah = (n: number) => `Rp ${n.toLocaleString('id-ID')}`

// A fixed zone keeps server and browser output identical.
export const tanggal = (d: string | Date) =>
  new Date(d).toLocaleString('id-ID', { dateStyle: 'medium', timeStyle: 'short', timeZone: 'Asia/Jakarta' })

export const STATUS: Record<string, string> = {
  pending: 'Menunggu pembayaran',
  paid: 'Dibayar, sedang disiapkan',
  shipped: 'Dikirim',
  completed: 'Selesai',
  expired: 'Kedaluwarsa',
  cancelled: 'Dibatalkan',
}
export const RETURN_STATUS: Record<string, string> = {
  requested: 'Menunggu dicek',
  approved: 'Disetujui',
  rejected: 'Ditolak',
  done: 'Selesai',
}

const COLORS: Record<string, string> = {
  hitam: '#26262c', putih: '#f4efe8', sage: '#9db39a', maroon: '#7a1f35', 'dusty pink': '#d9a0a4', navy: '#25345f',
  mocca: '#a37b61', krem: '#e8d8bd', abu: '#8d9097', hijau: '#2f6b4f', biru: '#4a78b8', merah: '#b3303a', coklat: '#6e4a35',
}
export const colorHex = (name: string) => COLORS[name.trim().toLowerCase()] ?? '#8f8a94'

export const waLink = (number: string, text: string) => `https://wa.me/${number}?text=${encodeURIComponent(text)}`
