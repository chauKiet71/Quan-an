import { SearchX } from "lucide-react";
import { StateScreen } from "@/components/state-screen";

export default function NotFound() {
  return (
    <StateScreen
      sticker={<SearchX className="size-14 text-forest-3" />}
      tone="lime"
      title="Không tìm thấy trang"
      description="Đường dẫn này không tồn tại hoặc đã bị đổi."
      action={{ href: "/", label: "Về trang chủ" }}
    />
  );
}
