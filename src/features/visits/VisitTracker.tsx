"use client";

import { usePathname } from "next/navigation";
import { useEffect } from "react";

/** Reports each public page view once, after it is shown. Filters and search are not new views. */
export function VisitTracker() {
  const pathname = usePathname();

  useEffect(() => {
    const body = JSON.stringify({ path: pathname });
    const sent =
      typeof navigator.sendBeacon === "function" &&
      navigator.sendBeacon("/api/visit", new Blob([body], { type: "application/json" }));
    if (!sent) {
      fetch("/api/visit", {
        method: "POST",
        body,
        headers: { "Content-Type": "application/json" },
        keepalive: true,
      }).catch(() => undefined);
    }
  }, [pathname]);

  return null;
}
