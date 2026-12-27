import fs from "fs";
import path from "path";
import crypto from "crypto";
import { extractText } from "unpdf";
import mammoth from "mammoth";
import { getStorageRoot } from "@/lib/utils";

const MAX_RESUME_BYTES = 5 * 1024 * 1024; // 5 MB

export type ResumeFileType = "pdf" | "docx";

export function validateResumeFile(
  fileName: string,
  mimeType: string,
  buffer: Buffer
): { valid: true; fileType: ResumeFileType } | { valid: false; error: string } {
  if (buffer.length === 0) {
    return { valid: false, error: "Uploaded file is empty." };
  }
  if (buffer.length > MAX_RESUME_BYTES) {
    return { valid: false, error: "File exceeds the 5 MB size limit." };
  }

  const ext = path.extname(fileName).toLowerCase();
  const isPdfMagic =
    buffer.length >= 5 && buffer.subarray(0, 5).toString("ascii") === "%PDF-";
  const isZipMagic =
    buffer.length >= 4 &&
    buffer[0] === 0x50 &&
    buffer[1] === 0x4b &&
    buffer[2] === 0x03 &&
    buffer[3] === 0x04;

  if (ext === ".pdf" || mimeType === "application/pdf") {
    if (!isPdfMagic) {
      return { valid: false, error: "Invalid PDF signature. Please upload a valid PDF file." };
    }
    return { valid: true, fileType: "pdf" };
  }

  if (
    ext === ".docx" ||
    mimeType === "application/vnd.openxmlformats-officedocument.wordprocessingml.document"
  ) {
    if (!isZipMagic) {
      return { valid: false, error: "Invalid DOCX signature. Please upload a valid DOCX file." };
    }
    return { valid: true, fileType: "docx" };
  }

  return { valid: false, error: "Unsupported format. Only PDF and DOCX resumes are accepted." };
}

export async function extractResumeRawText(
  buffer: Buffer,
  fileType: ResumeFileType
): Promise<string> {
  if (fileType === "pdf") {
    const result = await extractText(new Uint8Array(buffer), { mergePages: true });
    const text = Array.isArray(result.text) ? result.text.join("\n") : result.text;
    return text.replace(/\u0000/g, "").trim();
  }

  const result = await mammoth.extractRawText({ buffer });
  return result.value.replace(/\u0000/g, "").trim();
}

export function saveResumeFile(
  userId: string,
  fileType: ResumeFileType,
  buffer: Buffer
): string {
  const storageRoot = getStorageRoot();
  const safeUserDir = path.isAbsolute(storageRoot)
    ? path.join(storageRoot, "resumes", userId)
    : path.resolve(/*turbopackIgnore: true*/ process.cwd(), storageRoot, "resumes", userId);
  fs.mkdirSync(safeUserDir, { recursive: true });
  const uniqueName = `${crypto.randomUUID()}.${fileType}`;
  const fullPath = path.join(safeUserDir, uniqueName);
  fs.writeFileSync(fullPath, buffer);
  return path.isAbsolute(storageRoot) ? fullPath : path.relative(process.cwd(), fullPath);
}
