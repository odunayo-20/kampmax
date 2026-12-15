import { ImageResponse } from "next/og";

// The picture WhatsApp, Telegram, X, Facebook and the rest show when an invite link is pasted.
export const alt = "Join Kampmax and get credit after your first purchase";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

export default function Image() {
  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          alignItems: "center",
          padding: "0 80px",
          background: "linear-gradient(135deg, #0B2345 0%, #103463 55%, #1769E0 100%)",
          color: "#FFFFFF",
          fontFamily: "sans-serif",
        }}
      >
        <div
          style={{
            width: 260,
            height: 260,
            borderRadius: 56,
            background: "#FFFFFF",
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            flexShrink: 0,
          }}
        >
          <svg width="200" height="203" viewBox="105 85 320 325" fill="none">
            <path d="M192 404 C155 404 120 375 120 332 C120 286 150 248 188 220 L242 182 L248 232 L202 265 C176 284 162 305 162 328 C162 352 180 368 204 368 L204 404 Z" fill="#E86100" />
            <path d="M120 178 C120 138 152 108 192 108 L212 108 L212 404 L160 404 C138 404 120 386 120 364 Z" fill="#0066FF" />
            <path d="M212 300 L304 404 L420 404 L296 268 L212 300 Z" fill="#0047BA" />
            <path d="M124 336 C124 300 148 262 188 232 L344 116 L310 90 L404 104 L390 198 L356 172 L212 280 C182 302 166 324 162 344 C150 354 135 348 124 336 Z" fill="#FFA800" />
            <path d="M344 116 L404 104 L390 198 L356 172 Z" fill="#FFC700" />
          </svg>
        </div>
        <div style={{ display: "flex", flexDirection: "column", marginLeft: 64, width: 716 }}>
          <div style={{ fontSize: 30, fontWeight: 700, color: "#FFC700", letterSpacing: 2 }}>KAMPMAX</div>
          <div style={{ fontSize: 68, fontWeight: 800, lineHeight: 1.05, marginTop: 12 }}>You&apos;re invited to Kampmax</div>
          <div style={{ fontSize: 32, lineHeight: 1.3, marginTop: 24, color: "#DCE8FB" }}>
            Join with your friend&apos;s code and get credit after your first purchase.
          </div>
        </div>
      </div>
    ),
    size,
  );
}
