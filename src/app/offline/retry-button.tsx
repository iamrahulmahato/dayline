"use client";

import { Button } from "@/components/ui/controls";
import { hardNavigate } from "@/lib/navigation";

export function RetryButton() {
  return (
    <Button variant="primary" full onClick={() => hardNavigate("/today")}>
      Try again
    </Button>
  );
}
