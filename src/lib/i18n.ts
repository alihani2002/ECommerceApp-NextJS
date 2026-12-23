/**
 * Bilingual dictionary (English & Arabic) + DescriptionFormatter ported from .NET
 */
export type Locale = "en" | "ar";

export const translations: Record<Locale, Record<string, string>> = {
  en: {
    home: "Home",
    shop: "Shop",
    orders: "Orders",
    trackOrder: "Track Order",
    dashboard: "Dashboard",
    login: "Log in",
    logout: "Logout",
    register: "Register",
    yourCart: "Your Cart",
    ourProducts: "Our Products",
    getYoursNow: "GET YOURS NOW",
    freeShipping: "Free Shipping · شحن مجاني",
    addToCart: "Add to Cart",
    buyItNow: "BUY IT NOW",
    size: "Size",
    quantity: "Quantity",
    subtotal: "Subtotal",
    shipping: "Shipping",
    total: "Total",
    checkout: "Checkout",
    viewCart: "View Cart",
    continueShopping: "Continue Shopping",
    startShopping: "Start Shopping",
    emptyCart: "Your cart is empty",
    emptyCartDesc: "Looks like you haven't added anything to your cart yet.",
    proceedToCheckout: "Proceed To Checkout",
    cashOnDelivery: "Cash on Delivery",
    confirmOrder: "Confirm Order",
    contactInfo: "Contact Information",
    firstName: "First Name",
    lastName: "Last Name",
    phoneNumber: "Phone Number",
    deliveryAddress: "Delivery Address",
    governorate: "Governorate",
    selectGovernorate: "Select Governorate",
    detailedAddress: "Detailed Address",
    orderNotes: "Order Notes",
    discountCode: "Discount Code",
    apply: "Apply",
    orderConfirmed: "Order Confirmed!",
    thankYouPurchase: "Thank you for your purchase. We have received your order.",
    quickLinks: "Quick Links",
    privacyPolicy: "Privacy Policy",
    support: "Support",
    contactUs: "Contact Us",
    location: "Location",
    phoneNumbers: "Phone Numbers",
    email: "Email",
    chatOnWhatsApp: "Chat on WhatsApp",
    announcement1: "NEW SEASON · MADE FOR EVERYDAY",
    announcement2: "SECURE CASH ON DELIVERY",
    findYourFit: "Find your fit",
    findYourFitSub: "Enter your height and weight for a size recommendation.",
    heightCm: "Height (cm)",
    weightKg: "Weight (kg)",
    findMySize: "Find my size",
    noProductsFound: "No products found",
    allCategories: "All Categories",
    searchProducts: "Search products...",
  },
  ar: {
    home: "الرئيسية",
    shop: "المتجر",
    orders: "طلباتي",
    trackOrder: "تتبع الطلب",
    dashboard: "لوحة التحكم",
    login: "تسجيل الدخول",
    logout: "تسجيل الخروج",
    register: "إنشاء حساب",
    yourCart: "سلة المشتريات",
    ourProducts: "منتجاتنا",
    getYoursNow: "اطلب الآن",
    freeShipping: "شحن مجاني · Free Shipping",
    addToCart: "أضف إلى السلة",
    buyItNow: "اشترِ الآن",
    size: "المقاس",
    quantity: "الكمية",
    subtotal: "المجموع الفرعي",
    shipping: "الشحن",
    total: "الإجمالي",
    checkout: "إتمام الطلب",
    viewCart: "عرض السلة",
    continueShopping: "متابعة التسوق",
    startShopping: "ابدأ التسوق",
    emptyCart: "سلة المشتريات فارغة",
    emptyCartDesc: "لم تقم بإضافة أي منتجات إلى السلة بعد.",
    proceedToCheckout: "المتابعة لإتمام الطلب",
    cashOnDelivery: "الدفع عند الاستلام",
    confirmOrder: "تأكيد الطلب",
    contactInfo: "بيانات التواصل",
    firstName: "الاسم الأول",
    lastName: "الاسم الأخير",
    phoneNumber: "رقم الهاتف",
    deliveryAddress: "عنوان التوصيل",
    governorate: "المحافظة",
    selectGovernorate: "اختر المحافظة",
    detailedAddress: "العنوان بالتفصيل",
    orderNotes: "ملاحظات الطلب",
    discountCode: "كود الخصم",
    apply: "تطبيق",
    orderConfirmed: "تم تأكيد طلبك!",
    thankYouPurchase: "شكراً لتسوقك معنا. تم استلام طلبك بنجاح.",
    quickLinks: "روابط سريعة",
    privacyPolicy: "سياسة الخصوصية",
    support: "الدعم الفني",
    contactUs: "تواصل معنا",
    location: "العنوان",
    phoneNumbers: "أرقام الهاتف",
    email: "البريد الإلكتروني",
    chatOnWhatsApp: "تواصل عبر واتساب",
    announcement1: "موسم جديد · مصمم لكل يوم",
    announcement2: "دفع آمن عند الاستلام",
    findYourFit: "اعرف مقاسك المناسب",
    findYourFitSub: "أدخل طولك ووزنك لمعرفة المقاس المقترح.",
    heightCm: "الطول (سم)",
    weightKg: "الوزن (كجم)",
    findMySize: "احسب مقاسي",
    noProductsFound: "لا توجد منتجات مطابقة",
    allCategories: "كل الأقسام",
    searchProducts: "ابحث عن منتج...",
  },
};

export function escapeHtml(str: string): string {
  return str
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

/**
 * Port of EaglesTeam.Web.UI.Helpers.DescriptionFormatter.ToHtml
 */
export function formatDescriptionToHtml(raw: string | null | undefined): string {
  if (!raw || !raw.trim()) return "";

  let html = escapeHtml(raw.trim()).replace(/\r\n/g, "\n");
  html = html.replace(/\*\*(.+?)\*\*/g, "<strong>$1</strong>");
  html = html.replace(/[ \t]+-[ \t]+/g, "\n- ");
  html = html.replace(/\s*(<strong>)/g, "\n$1");
  html = html.replace(/(<\/strong>)\s*/g, "$1\n");

  const out: string[] = [];
  let inList = false;

  for (const rawLine of html.split("\n")) {
    const line = rawLine.trim();
    if (!line) continue;
    if (!/[\p{L}\p{N}]/u.test(line)) continue;

    if (line.startsWith("- ")) {
      if (!inList) {
        out.push('<ul class="desc-list">');
        inList = true;
      }
      out.push(`<li>${line.slice(2)}</li>`);
      continue;
    }

    if (inList) {
      out.push("</ul>");
      inList = false;
    }
    const isHeading = line.startsWith("<strong>") && line.endsWith("</strong>") && line.length < 90;
    out.push(isHeading ? `<h3 class="desc-heading">${line}</h3>` : `<p>${line}</p>`);
  }

  if (inList) out.push("</ul>");
  return out.join("");
}

export function normalizeWhatsAppDigits(rawWa?: string | null, fallbackPhone?: string | null): string {
  const source = rawWa && rawWa.trim() ? rawWa : fallbackPhone || "";
  let digits = source.replace(/\D/g, "");
  if (digits.startsWith("00")) digits = digits.slice(2);
  else if (digits.startsWith("0") && digits.length === 11) digits = "20" + digits.slice(1);
  else if (!digits.startsWith("20") && digits.length === 10) digits = "20" + digits;
  return digits || "201098258326";
}
