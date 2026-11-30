import { toast } from "sonner";

/**
 * Web browsers block websites from opening shared-drive folders directly.
 * Web links (SharePoint / OneDrive) open in a new tab; drive paths are copied
 * so the user can paste them into File Explorer.
 */
export async function openDocumentFolder(path: string | null | undefined) {
  const value = (path ?? "").trim();
  if (!value) {
    toast.error("No document folder saved for this enquiry yet.");
    return;
  }
  if (/^https?:\/\//i.test(value)) {
    window.open(value, "_blank", "noopener,noreferrer");
    return;
  }
  try {
    await navigator.clipboard.writeText(value);
    toast.success("Folder path copied", {
      description: "Press Win + E, paste it into the address bar and hit Enter.",
    });
  } catch {
    toast.message("Copy this folder path", { description: value });
  }
}
