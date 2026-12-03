import { requireAdmin, HttpError } from "@/lib/session";
import { getSetting } from "@/lib/settings";
import QRCode from "qrcode";

export const dynamic = "force-dynamic";

// Printable QR for the guest self-entry table card. Admin only.
export async function GET() {
  try {
    await requireAdmin(); // staff -> 403
    const token = (await getSetting("qr_token")) ?? "";
    const base = process.env.NEXT_PUBLIC_APP_URL || "http://localhost:3000";
    const svg = await QRCode.toString(`${base}/q/${token}`, {
      type: "svg",
      margin: 2,
      width: 320,
      color: { dark: "#171717", light: "#FFFFFF" },
    });
    return new Response(svg, {
      headers: { "content-type": "image/svg+xml", "X-Robots-Tag": "noindex" },
    });
  } catch (e) {
    if (e instanceof HttpError) return new Response("Forbidden", { status: e.status });
    return new Response("Error", { status: 500 });
  }
}
