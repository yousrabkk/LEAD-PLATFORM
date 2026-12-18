export const metadata = { title: "Admin | AIESEC in Algeria", robots: { index: false, follow: false } };

export default function AuthLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="au">
      <header className="au-top">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img className="au-brand" src="/assets/admin-brand.jpeg" alt="AIESEC in Algeria — Facilitating Leadership" width={579} height={214} />
      </header>
      <div className="au-stage">{children}</div>
      <footer className="au-foot">AIESEC in Algeria &bull; Offline Lead Capture Portal &bull; &copy; 2026 AIESEC in Algeria</footer>
    </div>
  );
}
