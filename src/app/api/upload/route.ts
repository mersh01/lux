import { mkdir, writeFile } from "fs/promises";
import path from "path";
import { randomUUID } from "crypto";
import { catchRoute, jsonError, requireSession } from "@/lib/auth";

function sniffImage(buf: Buffer) {
  if (buf.length > 2 && buf[0] === 0xff && buf[1] === 0xd8) return "jpg";
  if (buf.length > 3 && buf[0] === 0x89 && buf[1] === 0x50 && buf[2] === 0x4e && buf[3] === 0x47) return "png";
  if (buf.length > 3 && buf[0] === 0x47 && buf[1] === 0x49 && buf[2] === 0x46) return "gif";
  if (
    buf.length > 11 &&
    buf.toString("ascii", 0, 4) === "RIFF" &&
    buf.toString("ascii", 8, 12) === "WEBP"
  ) {
    return "webp";
  }
  return null;
}

export async function POST(request: Request) {
  try {
    await requireSession(["hotel_owner", "hotel_staff", "admin"]);
    const form = await request.formData();
    const file = form.get("file");
    if (!(file instanceof File)) return jsonError("Choose an image file", 400);
    if (file.size > 5 * 1024 * 1024) return jsonError("Image must be under 5MB", 400);
    const buffer = Buffer.from(await file.arrayBuffer());
    const ext = sniffImage(buffer);
    if (!ext) return jsonError("Use JPG, PNG, WEBP, or GIF", 400);
    const name = `${Date.now()}-${randomUUID()}.${ext}`;
    const dir = path.join(process.cwd(), "public", "uploads");
    await mkdir(dir, { recursive: true });
    await writeFile(path.join(dir, name), buffer);
    return Response.json({ url: `/uploads/${name}` });
  } catch (error) {
    return catchRoute(error);
  }
}
