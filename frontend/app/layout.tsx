import "./globals.css";

export const metadata = {
  title: "Gemini Hackathon – Reddit Insights",
  description: "Evidence-first Reddit insights dashboard (Gemini Hackathon project)"
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
