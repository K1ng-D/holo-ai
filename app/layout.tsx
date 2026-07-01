import "./globals.css";
import { AuthProvider } from "@/context/AuthContext";

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en">
      <body className="min-h-screen bg-[#05070f] text-white antialiased">
        <AuthProvider>
          {/* Global cyber background */}
          <div className="relative min-h-screen overflow-hidden">
            {/* Glow blobs */}
            <div className="pointer-events-none absolute -top-40 -left-40 h-[520px] w-[520px] rounded-full bg-cyan-500/20 blur-3xl" />
            <div className="pointer-events-none absolute -bottom-40 -right-40 h-[620px] w-[620px] rounded-full bg-fuchsia-500/20 blur-3xl" />

            {/* Grid overlay */}
            <div
              className="pointer-events-none absolute inset-0 opacity-[0.22]"
              style={{
                backgroundImage:
                  "linear-gradient(rgba(34,211,238,0.08) 1px, transparent 1px), linear-gradient(90deg, rgba(34,211,238,0.08) 1px, transparent 1px)",
                backgroundSize: "42px 42px",
              }}
            />

            <div className="relative">{children}</div>
          </div>
        </AuthProvider>
      </body>
    </html>
  );
}
