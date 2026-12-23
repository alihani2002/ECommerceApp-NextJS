import { getSiteSettings } from "@/lib/services/settings";

export const dynamic = "force-dynamic";

export default async function PrivacyPage() {
  const settings = await getSiteSettings();
  return (
    <div className="container py-5" style={{ maxWidth: 800, minHeight: "60vh" }}>
      <h1 className="h2 fw-bold mb-4">Privacy Policy</h1>
      <p className="text-muted">
        At <strong>{settings.BrandName}</strong>, we respect your privacy and only collect the contact and shipping
        information required to fulfill and deliver your orders across Egypt.
      </p>
      <h2 className="h5 fw-bold mt-4">Information We Collect</h2>
      <p className="text-muted">
        When you place an order, we collect your name, phone number, delivery governorate, and street address so our
        courier partner can deliver your package accurately.
      </p>
      <h2 className="h5 fw-bold mt-4">Contact Us</h2>
      <p className="text-muted">
        For any questions about your data or orders, reach us at{" "}
        <a href={`mailto:${settings.ContactEmail || "AGHAEG96@GMAIL.COM"}`}>
          {settings.ContactEmail || "AGHAEG96@GMAIL.COM"}
        </a>
        .
      </p>
    </div>
  );
}
