import { ImageResponse } from "next/og";

export const alt = "EcomPartner — Plateforme E-commerce & Opérations COD";
export const size = {
  width: 1200,
  height: 630,
};
export const contentType = "image/png";

export default function OpenGraphImage() {
  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          flexDirection: "column",
          justifyContent: "space-between",
          padding: "64px 72px",
          background:
            "radial-gradient(circle at 85% 15%, rgba(16, 185, 129, 0.28) 0%, transparent 45%), radial-gradient(circle at 15% 85%, rgba(37, 99, 235, 0.28) 0%, transparent 45%), #020617",
          color: "#f8fafc",
          fontFamily: "sans-serif",
        }}
      >
        <div
          style={{
            display: "flex",
            alignItems: "center",
            gap: "14px",
          }}
        >
          <div
            style={{
              width: "48px",
              height: "48px",
              borderRadius: "12px",
              background: "linear-gradient(135deg, #10b981 0%, #2563eb 100%)",
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              fontSize: "24px",
              fontWeight: 800,
              color: "#ffffff",
            }}
          >
            EP
          </div>
          <div style={{ display: "flex", flexDirection: "column" }}>
            <span style={{ fontSize: "28px", fontWeight: 800, letterSpacing: "-0.02em" }}>
              EcomPartner
            </span>
            <span style={{ fontSize: "14px", color: "#34d399", fontWeight: 600 }}>
              OPERATING SYSTEM
            </span>
          </div>
        </div>

        <div style={{ display: "flex", flexDirection: "column", gap: "18px", maxWidth: "920px" }}>
          <div
            style={{
              fontSize: "54px",
              fontWeight: 800,
              lineHeight: 1.12,
              letterSpacing: "-0.03em",
              color: "#ffffff",
            }}
          >
            Infrastructure E-commerce COD & Réseau Partenaires
          </div>
          <div
            style={{
              fontSize: "24px",
              lineHeight: 1.4,
              color: "#cbd5e1",
            }}
          >
            Catalogue, confirmation, logistique, suivi en temps réel et règlement transparent.
          </div>
        </div>

        <div
          style={{
            display: "flex",
            alignItems: "center",
            justifyContent: "space-between",
            borderTop: "1px solid rgba(255, 255, 255, 0.14)",
            paddingTop: "24px",
            fontSize: "18px",
            color: "#94a3b8",
          }}
        >
          <span>Tunisie · Cash on Delivery</span>
          <span style={{ color: "#34d399", fontWeight: 600 }}>Together, We Grow.</span>
        </div>
      </div>
    ),
    size,
  );
}
