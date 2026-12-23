import { NextRequest, NextResponse } from "next/server";
import { getAllProducts } from "@/lib/services/catalog";
import { isDiscountActive } from "@/types";

export async function GET(req: NextRequest) {
  const origin = req.nextUrl.origin;
  const allProducts = await getAllProducts(true);

  const products = allProducts.map((p) => {
    const regularPrice =
      p.Sizes && p.Sizes.length > 0
        ? Math.min(...p.Sizes.map((s) => Number(s.Price || p.BasePrice || 0)))
        : Number(p.BasePrice ?? 0);

    const saleActive = isDiscountActive(p.DiscountPercentage, p.DiscountExpiryDate);
    const salePrice = saleActive
      ? regularPrice * (1 - Number(p.DiscountPercentage) / 100)
      : null;

    const available = !p.TrackInventory || p.Stock > 0 || p.ContinueSellingWhenOutOfStock;
    const rawImg = p.Images[0]?.ImageUrl;
    const imageUrl = !rawImg
      ? null
      : /^https?:\/\//i.test(rawImg)
      ? rawImg
      : `${origin}${rawImg.startsWith("/") ? rawImg : "/" + rawImg}`;

    return {
      id: String(p.Id),
      title: p.Name,
      description: p.Description?.trim() || p.Name,
      availability: available ? "in stock" : "out of stock",
      condition: "new",
      price: `${regularPrice.toFixed(2)} EGP`,
      sale_price: salePrice !== null ? `${salePrice.toFixed(2)} EGP` : null,
      link: `${origin}/Shop/Details/${p.Id}`,
      image_link: imageUrl,
      brand: p.CategoryName || "Agha Clothes",
      item_group_id: p.Sku?.trim() || String(p.Id),
      google_product_category: "Apparel & Accessories",
    };
  });

  return NextResponse.json(
    { products },
    {
      headers: {
        "Cache-Control": "public, max-age=900",
      },
    }
  );
}
