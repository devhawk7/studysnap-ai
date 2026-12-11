import { GeistSans } from "geist/font/sans";
import "./style.css";
export const metadata = {
  title: "StudySnap AI · Study studio",
  description:
    "Turn your lecture notes into summaries, flashcards and quizzes.",
};
export default function Layout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className={GeistSans.className}>
      <body>{children}</body>
    </html>
  );
}
