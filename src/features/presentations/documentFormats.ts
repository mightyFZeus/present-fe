export const documentFormats = [
  "pdf", "pptx", "ppt", "odp", "docx", "doc", "odt", "rtf", "txt", "md",
] as const;

export type DocumentFormat = typeof documentFormats[number];
export const uploadLimitBytes = 30_000_000;
export const acceptedDocuments = documentFormats.map((format) => "." + format).join(",");
export const documentTypes = documentFormats.join(", ").toUpperCase();
const extension = new RegExp("\\.(" + documentFormats.join("|") + ")$", "i");

export function documentTitle(filename: string) {
  return filename.replace(extension, "");
}

export function documentError(file?: Pick<File, "name" | "size">) {
  if (!file || !extension.test(file.name)) return "Choose one of these file types. " + documentTypes;
  if (!file.size) return "This file is empty. Choose a file with content.";
  if (file.size > uploadLimitBytes) return "This file is too large. Choose a file up to 30 MB.";
  if (new TextEncoder().encode(file.name).length > 255) return "Shorten the file name and try again.";
}
