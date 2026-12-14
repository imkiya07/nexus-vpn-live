export function toast(message: string, kind: "success" | "error" = "success") {
  if (typeof window === "undefined") return;
  window.dispatchEvent(new CustomEvent("biku-toast", { detail: { message, kind } }));
}
