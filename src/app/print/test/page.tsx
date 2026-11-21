import type { Metadata } from "next";
import { requireRolePage } from "@/lib/auth";
import { DocPaper } from "@/components/print/doc-paper";
import { testPageDoc } from "@/lib/printer/document";
import { parseReceiptWidth } from "@/lib/receipt";
import { fmtTime } from "@/server/print-jobs";

export const metadata: Metadata = { title: "In thử" };
export const dynamic = "force-dynamic";

/** Trang in thử cho kết nối "Hộp thoại in của trình duyệt". */
export default async function PrintTestPage({ searchParams }: { searchParams: Promise<{ w?: string }> }) {
  const { w } = await searchParams;
  await requireRolePage("OWNER");
  const width = parseReceiptWidth(w);
  return (
    <DocPaper
      width={width}
      doc={testPageDoc({ width, connector: "Trình duyệt", textMode: "Font máy tính", printedAt: fmtTime(new Date()) })}
    />
  );
}
