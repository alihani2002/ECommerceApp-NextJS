export enum OrderStatus {
  Pending = 0,
  Seen = 1,
  Shipped = 2,
  Delivered = 3,
  Cancelled = 4,
}

export const OrderStatusLabels: Record<number, string> = {
  [OrderStatus.Pending]: "Pending",
  [OrderStatus.Seen]: "Confirmed",
  [OrderStatus.Shipped]: "Shipped",
  [OrderStatus.Delivered]: "Delivered",
  [OrderStatus.Cancelled]: "Cancelled",
};

export enum DiscountType {
  Percentage = 0,
  FixedAmount = 1,
}

export enum PageViewType {
  Home = 1,
  Shop = 2,
  Product = 3,
  AddToCart = 4,
  Cart = 5,
  Checkout = 6,
  OrderPlaced = 7,
}

export interface Category {
  Id: number;
  Name: string;
  Description: string | null;
  ImageUrl: string | null;
  IsDeleted: boolean;
  CreatedOn: Date | string;
}

export interface ProductImage {
  Id: number;
  ImageUrl: string | null;
  ProductId: number;
  DisplayOrder: number;
  WoodColorId: number | null;
  IsDeleted: boolean;
}

export interface ProductSize {
  Id: number;
  SizeName: string;
  Price: number;
  Sku: string | null;
  Stock: number;
  MinHeightCm: number | null;
  MaxHeightCm: number | null;
  MinWeightKg: number | null;
  MaxWeightKg: number | null;
  TrackInventory: boolean;
  ContinueSellingWhenOutOfStock: boolean;
  ProductId: number;
  IsDeleted: boolean;
}

export interface Product {
  Id: number;
  Name: string;
  Description: string | null;
  BasePrice: number | null;
  Stock: number;
  TrackInventory: boolean;
  ContinueSellingWhenOutOfStock: boolean;
  Sku: string | null;
  IsActive: boolean;
  ShippingPrice: number;
  HasFreeShipping: boolean;
  CategoryId: number | null;
  DiscountPercentage: number | null;
  DiscountExpiryDate: Date | string | null;
  DisplayOrder: number;
  IsDeleted: boolean;
  CreatedOn: Date | string;
  LastUpdatedOn: Date | string | null;
  CategoryName?: string | null;
  Images: ProductImage[];
  Sizes: ProductSize[];
}

export interface CartItem {
  Id: number;
  UserId: string;
  ProductId: number;
  Quantity: number;
  ProductSizeId: number | null;
  WoodColorId: number | null;
  DateCreated: Date | string;
  Product: Product;
  ProductSize?: ProductSize | null;
}

export interface Coupon {
  Id: number;
  Code: string;
  Type: DiscountType;
  Value: number;
  StartDate: Date | string;
  EndDate: Date | string;
  IsGlobal: boolean;
  ProductId: number | null;
  ProductName?: string | null;
  IsActive: boolean;
  IsDeleted: boolean;
}

export interface OrderItem {
  Id: number;
  OrderId: number;
  ProductId: number;
  ProductName: string;
  SizeName: string | null;
  Price: number;
  Quantity: number;
  ShippingPrice: number;
  WoodColorId: number | null;
  WoodColorName: string | null;
}

export interface Order {
  Id: number;
  UserId: string | null;
  UserEmail?: string | null;
  UserName?: string | null;
  OrderDate: Date | string;
  TotalAmount: number;
  CouponId: number | null;
  CouponCode?: string | null;
  DiscountAmount: number;
  Status: OrderStatus;
  RequiredAddress: string;
  RequiredPhoneNumber: string;
  FirstName: string | null;
  LastName: string | null;
  CompanyName: string | null;
  Country: string | null;
  AddressLine2: string | null;
  State: string | null;
  PostZip: string | null;
  Email: string | null;
  OrderNotes: string | null;
  IsSeenByAdmin: boolean;
  SeenAt: Date | string | null;
  EstimatedDeliveryTime: Date | string | null;
  IsDeleted: boolean;
  BostaDeliveryId: string | null;
  BostaTrackingNumber: string | null;
  BostaStateCode: number | null;
  BostaStateName: string | null;
  BostaExceptionReason: string | null;
  BostaUpdatedAtUtc: Date | string | null;
  OrderItems: OrderItem[];
}

export interface ShippingRate {
  Id: number;
  Governorate: string;
  Price: number;
}

export const SHIPPING_ARABIC_NAMES: Record<string, string> = {
  Cairo: "القاهرة",
  Giza: "الجيزة",
  Qalyubia: "القليوبية",
  Alexandria: "الإسكندرية",
  "Port Said": "بورسعيد",
  Suez: "السويس",
  Ismailia: "الإسماعيلية",
  Damietta: "دمياط",
  Dakahlia: "الدقهلية",
  Sharqia: "الشرقية",
  Gharbia: "الغربية",
  Monufia: "المنوفية",
  Beheira: "البحيرة",
  "Kafr El Sheikh": "كفر الشيخ",
  Faiyum: "الفيوم",
  "Beni Suef": "بني سويف",
  Minya: "المنيا",
  Assiut: "أسيوط",
  Sohag: "سوهاج",
  Qena: "قنا",
  Luxor: "الأقصر",
  Aswan: "أسوان",
  "Red Sea": "البحر الأحمر",
  "New Valley": "الوادي الجديد",
  Matrouh: "مطروح",
  "North Sinai": "شمال سيناء",
  "South Sinai": "جنوب سيناء",
};

export const UNSERVED_GOVERNORATES = ["North Sinai"];

export const DEFAULT_SHIPPING_RATES: Array<{ Name: string; Price: number }> = [
  { Name: "Cairo", Price: 100 },
  { Name: "Giza", Price: 100 },
  { Name: "Qalyubia", Price: 100 },
  { Name: "Alexandria", Price: 100 },
  { Name: "Port Said", Price: 100 },
  { Name: "Suez", Price: 100 },
  { Name: "Ismailia", Price: 100 },
  { Name: "Damietta", Price: 100 },
  { Name: "Dakahlia", Price: 100 },
  { Name: "Sharqia", Price: 100 },
  { Name: "Gharbia", Price: 100 },
  { Name: "Monufia", Price: 80 },
  { Name: "Beheira", Price: 100 },
  { Name: "Kafr El Sheikh", Price: 100 },
  { Name: "Faiyum", Price: 120 },
  { Name: "Beni Suef", Price: 120 },
  { Name: "Minya", Price: 120 },
  { Name: "Assiut", Price: 120 },
  { Name: "Sohag", Price: 140 },
  { Name: "Qena", Price: 140 },
  { Name: "Luxor", Price: 140 },
  { Name: "Aswan", Price: 140 },
  { Name: "Red Sea", Price: 140 },
  { Name: "New Valley", Price: 140 },
  { Name: "Matrouh", Price: 140 },
  { Name: "North Sinai", Price: 140 },
  { Name: "South Sinai", Price: 140 },
];

export interface SiteSettings {
  Id: number;
  BrandName: string;
  Tagline: string | null;
  Description: string | null;
  LogoUrl: string | null;
  FaviconUrl: string | null;
  HeroImageUrl: string | null;
  HeroImagesJson: string | null;
  HeroVideoUrl: string | null;
  HeroMediaType: string;
  HeroMediaFit: string;
  HeroAutoPlayInterval: number;
  HeroTitle: string | null;
  HeroSubtitle: string | null;
  HeroDescription: string | null;
  HeroPrimaryColor: string;
  HeroSecondaryColor: string;
  HeroOverlayColor: string;
  HeroOverlayOpacity: number;
  HeroTitleFontSize: number;
  HeroTitleVerticalOffset: number;
  HeroTitleAlignment: string;
  WhatsAppNumber: string | null;
  ContactEmail: string | null;
  PhoneNumber: string | null;
  Address: string | null;
  InstagramUrl: string | null;
  FacebookUrl: string | null;
  TikTokUrl: string | null;
  XUrl: string | null;
  TelegramBotToken: string | null;
  TelegramChatIds: string | null;
  BostaEnabled: boolean;
  BostaApiKey: string | null;
  BostaUseStaging: boolean;
  BostaWebhookSecret: string | null;
  BostaAllowOpenPackage: boolean;
  BostaAutoCreate: boolean;
  BostaAutoUpdateRates: boolean;
  BostaPickupGovernorate: string | null;
  BostaRateMarkup: number;
  BostaRatesUpdatedAtUtc: Date | string | null;
  BostaRatesLastResult: string | null;
  MetaPixelEnabled: boolean;
  MetaPixelId: string | null;
  GoogleVerificationCode: string | null;
  BingVerificationCode: string | null;
  MetaKeywords: string | null;
  EnableSearchEngineIndexing: boolean;
  RobotsCustomContent: string | null;
  CanonicalDomain: string | null;
  UpdatedAtUtc: Date | string;
}

export interface AppUser {
  Id: string;
  UserName: string;
  Email: string;
  FirstName: string | null;
  LastName: string | null;
  EmailConfirmed: boolean;
  IsDeleted: boolean;
  Roles: string[];
}

export function getHeroImageList(settings: Pick<SiteSettings, "HeroImagesJson" | "HeroImageUrl">): string[] {
  const list: string[] = [];
  if (settings.HeroImagesJson && settings.HeroImagesJson.trim()) {
    try {
      const parsed = JSON.parse(settings.HeroImagesJson);
      if (Array.isArray(parsed)) {
        for (const u of parsed) {
          if (typeof u === "string" && u.trim()) list.push(u.trim());
        }
      }
    } catch {
      const split = settings.HeroImagesJson.split(/[;,\n\r]+/);
      for (const s of split) {
        if (s.trim()) list.push(s.trim());
      }
    }
  }
  if (list.length === 0 && settings.HeroImageUrl && settings.HeroImageUrl.trim()) {
    list.push(settings.HeroImageUrl.trim());
  }
  return list;
}

export function isDiscountActive(
  discountPercentage: number | null | undefined,
  discountExpiryDate: Date | string | null | undefined
): boolean {
  if (!discountPercentage || discountPercentage <= 0) return false;
  if (!discountExpiryDate) return true;
  const exp = new Date(discountExpiryDate);
  if (isNaN(exp.getTime())) return true;
  return exp.getTime() > Date.now();
}

export function getEffectivePrice(product: Pick<Product, "BasePrice" | "DiscountPercentage" | "DiscountExpiryDate">): number {
  const base = Number(product.BasePrice ?? 0);
  if (isDiscountActive(product.DiscountPercentage, product.DiscountExpiryDate)) {
    return base * (1 - Number(product.DiscountPercentage) / 100);
  }
  return base;
}
