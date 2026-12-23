import { NextRequest, NextResponse } from "next/server";
import { requireAdmin } from "@/lib/auth";
import { createCategory, updateCategory, toggleCategoryStatus } from "@/lib/services/catalog";
import { uploadMediaFile } from "@/lib/storage";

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
      if (body.action === "toggle" && body.id) {
        await toggleCategoryStatus(Number(body.id));
        return NextResponse.json({ success: true });
      }
      return NextResponse.json({ success: false, message: "Unknown action" }, { status: 400 });
    }

    const formData = await req.formData();
    const id = formData.get("Id") ? Number(formData.get("Id")) : 0;
    const Name = String(formData.get("Name") || "").trim();
    const Description = String(formData.get("Description") || "").trim() || null;
    if (!Name) {
      return NextResponse.json({ success: false, message: "Category name is required." }, { status: 400 });
    }

    const imageFile = formData.get("imageFile") as File | null;
    let ImageUrl: string | null = null;
    if (imageFile && typeof imageFile.arrayBuffer === "function" && imageFile.size > 0) {
      ImageUrl = await uploadMediaFile(imageFile, "categories");
    }

    if (id > 0) {
      await updateCategory(id, { Name, Description, ImageUrl });
      return NextResponse.json({ success: true, id });
    } else {
      const newId = await createCategory({ Name, Description, ImageUrl });
      return NextResponse.json({ success: true, id: newId });
    }
  } catch (err: unknown) {
    return NextResponse.json(
      { success: false, message: err instanceof Error ? err.message : "Failed to save category" },
      { status: 500 }
    );
  }
}
