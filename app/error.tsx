'use client'
export default function ErrorPage({ retry }: { error: unknown; retry: () => void }) {
  return (
    <div className="wrap page empty">
      <h1 data-dodge>Halaman gagal dimuat</h1>
      <p className="lead" data-dodge>Server lagi bermasalah. Coba lagi sebentar.</p>
      <button className="btn primary" onClick={retry}>Coba lagi</button>
    </div>
  )
}
