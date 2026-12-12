import Studio from "@/components/Studio";
export default function Page() {
  return (
    <Studio
      demoEnabled={process.env.DEMO_MODE_ENABLED !== "false"}
      pdfLimit={Math.max(
        1,
        Math.min(100, Number(process.env.MAX_PDF_SIZE_MB) || 50),
      )}
    />
  );
}
