import { NextRequest, NextResponse } from "next/server";
import { requireAdmin } from "@/lib/auth";
import { createProduct, updateProduct, deleteProduct } from "@/lib/services/catalog";
import { uploadMediaFile } from "@/lib/storage";
import type { ProductSizeInput } from "@/lib/services/catalog";

export async function POST(req: NextRequest) {
  try {
    await requireAdmin();
  } catch {
    return NextResponse.json({ success: false, message: "Unauthorized" }, { status: 401 });
  }

  try {
    const contentType = req.headers.get("content-type") || "";
    if (contentType.includes("application/json")) {
      const body = await req.json();
      if (body.action === "delete" && body.id) {
        await deleteProduct(Number(body.id));
        return NextResponse.json({ success: true });
      }
      return NextResponse.json({ success: false, message: "Invalid JSON action" }, { status: 400 });
    }

    const formData = await req.formData();
    const idRaw = formData.get("Id");
    const isEdit = idRaw && Number(idRaw) > 0;

    const Name = String(formData.get("Name") || "").trim() || "Untitled product";
    const Description = String(formData.get("Description") || "").trim() || null;
    const BasePrice = formData.get("BasePrice") ? Number(formData.get("BasePrice")) : 0;
    const Stock = formData.get("Stock") ? Number(formData.get("Stock")) : 0;
    const isUnlimited = formData.get("IsUnlimitedStock") === "true" || formData.get("IsUnlimitedStock") === "on";
    const TrackInventory = !isUnlimited;
    const Sku = String(formData.get("Sku") || "").trim() || null;
    const IsActive = formData.get("IsActive") === "true" || formData.get("IsActive") === "on";
    const HasFreeShipping = formData.get("HasFreeShipping") === "true" || formData.get("HasFreeShipping") === "on";
    const CategoryId = formData.get("CategoryId") ? Number(formData.get("CategoryId")) : null;
    const DiscountPercentage =
      formData.get("DiscountPercentage") && String(formData.get("DiscountPercentage")).trim() !== ""
        ? Number(formData.get("DiscountPercentage"))
        : null;
    const expStr = String(formData.get("DiscountExpiryDate") || "").trim();
    const DiscountExpiryDate = expStr ? new Date(expStr) : null;
    const DisplayOrder = formData.get("DisplayOrder") ? Number(formData.get("DisplayOrder")) : 0;

    // Upload files
    const files = formData.getAll("uploadedImages") as File[];
    const uploadedUrls: string[] = [];
    for (const file of files) {
      if (file && typeof file.arrayBuffer === "function" && file.size > 0) {
        const url = await uploadMediaFile(file, "portfolio/images");
        if (url) uploadedUrls.push(url);
      }
    }

    let sizes: ProductSizeInput[] = [];
    const sizesJson = String(formData.get("SizesJson") || "");
    if (sizesJson) {
      try {
        sizes = JSON.parse(sizesJson);
      } catch {
        sizes = [];
      }
    }

    if (isEdit) {
      const deletedImageIdsJson = String(formData.get("DeletedImageIdsJson") || "[]");
      const DeletedImageIds: number[] = JSON.parse(deletedImageIdsJson);

      await updateProduct(Number(idRaw), {
        Name,
        Description,
        BasePrice,
        Stock,
        TrackInventory,
        Sku,
        IsActive,
        HasFreeShipping,
        CategoryId,
        DiscountPercentage,
        DiscountExpiryDate,
        DisplayOrder,
        NewImageUrls: uploadedUrls,
        DeletedImageIds,
        Sizes: sizes,
      });
      return NextResponse.json({ success: true, id: Number(idRaw) });
    } else {
      const newId = await createProduct({
        Name,
        Description,
        BasePrice,
        Stock,
        TrackInventory,
        Sku,
        IsActive,
        HasFreeShipping,
        CategoryId,
        DiscountPercentage,
        DiscountExpiryDate,
        DisplayOrder,
        ImageUrls: uploadedUrls,
        Sizes: sizes,
      });
      return NextResponse.json({ success: true, id: newId });
    }
  } catch (err: unknown) {
    return NextResponse.json(
      { success: false, message: err instanceof Error ? err.message : "Failed to save product" },
      { status: 500 }
    );
  }
}
