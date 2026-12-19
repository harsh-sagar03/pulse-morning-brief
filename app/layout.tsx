import "./globals.css";
export const metadata = {
  title: "Pulse · Morning operations",
  description: "Service reliability, traffic and daily operating costs.",
};
export default function Layout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
