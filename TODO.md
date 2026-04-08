# Bulk Price Update for Products without Sizes

## Goal
Add bulk update on /Admin/ManageProducts to auto-create default ProductSize (Price=BasePrice, SizeName="Default") for products with no sizes and valid BasePrice.

## Steps
- [x] 1. Add `BulkUpdatePricesForNoSizeProductsAsync()` method to ProductService.cs
- [x] 2. Add `[HttpPost]` bulk handling to AdminController.ManageProducts action
- [x] 3. Add bulk button/form and success message to ManageProducts.cshtml
- [x] 4. Test the feature

## Checkout Price Fix
- [x] Fixed BasePrice fallback for products without sizes in Checkout (total, table, subtotal)

## Previous Task Complete

## New Task: Professional Views + Feedback
COMPLETE

## Latest Feedback: Move Wood Color Selection
- [x] Removed wood color selection from Checkout.cshtml
- [ ] Add wood color selector to Shop/Details.cshtml under size selection (required)

## Progress


## Progress
Approved, implementing.


