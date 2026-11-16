using EaglesTeam.Core.Entities;
using EaglesTeam.Core.Interfaces;

using EaglesTeam.Services.Interfaces;
using Microsoft.EntityFrameworkCore;
using System.Linq;

namespace EaglesTeam.Services.Implementations
{
    public class ProductService : IProductService
    {
        private readonly IApplicationDbContext _context;
        private readonly IImageStorageService _imageStorageService;

        public ProductService(IApplicationDbContext context, IImageStorageService imageStorageService)
        {
            _context = context;
            _imageStorageService = imageStorageService;
        }

        public async Task CreateProductAsync(Product product, Microsoft.AspNetCore.Http.IFormFileCollection? images, IDictionary<int, Microsoft.AspNetCore.Http.IFormFile>? colorImages = null)
        {
            if (images != null && images.Count > 0)
            {
                var order = 0;
                foreach (var file in images)
                {
                    var url = await _imageStorageService.UploadImageAsync(file);
                    if (!string.IsNullOrEmpty(url))
                    {
                        product.Images.Add(new ProductImage { ImageUrl = url, DisplayOrder = order++ });
                    }
                }
            }

            if (colorImages != null && colorImages.Count > 0)
            {
                foreach (var kvp in colorImages)
                {
                    var woodColorId = kvp.Key;
                    var file = kvp.Value;
                    if (file != null && file.Length > 0)
                    {
                        var url = await _imageStorageService.UploadImageAsync(file);
                        if (!string.IsNullOrEmpty(url))
                        {
                            product.Images.Add(new ProductImage
                            {
                                ImageUrl = url,
                                WoodColorId = woodColorId
                            });
                        }
                    }
                }
            }

            // Clean up sizes
            if (product.Sizes != null)
            {
                var basePrice = product.BasePrice ?? 0;
                product.Sizes = product.Sizes
                    .Where(s => !string.IsNullOrWhiteSpace(s.SizeName))
                    .Select(s => { 
                        s.SizeName = s.SizeName!.Trim(); 
                        s.Price = basePrice; 
                        return s; 
                    })
                    .ToList();
            }

            _context.Products.Add(product);
            await _context.SaveChangesAsync();
        }

        public async Task UpdateProductAsync(Product product, Microsoft.AspNetCore.Http.IFormFileCollection? images, List<int>? deletedImageIds = null, Dictionary<int, int>? imageOrders = null, IDictionary<int, Microsoft.AspNetCore.Http.IFormFile>? colorImages = null)
        {
            var dbProduct = await _context.Products
                .Include(p => p.Images)
                .Include(p => p.Sizes)
                .FirstOrDefaultAsync(p => p.Id == product.Id);
            if (dbProduct == null) return;

            dbProduct.Name = product.Name;
            dbProduct.Description = product.Description;
            dbProduct.Stock = product.Stock;
            dbProduct.ShippingPrice = product.ShippingPrice;
            dbProduct.HasFreeShipping = product.HasFreeShipping;
            dbProduct.BasePrice = product.BasePrice;
            dbProduct.CategoryId = product.CategoryId;
            dbProduct.DisplayOrder = product.DisplayOrder;
            dbProduct.TrackInventory = product.TrackInventory;
            dbProduct.ContinueSellingWhenOutOfStock = product.ContinueSellingWhenOutOfStock;
            dbProduct.Sku = product.Sku;
            dbProduct.IsActive = product.IsActive;
            dbProduct.DiscountPercentage = product.DiscountPercentage;
            dbProduct.DiscountExpiryDate = product.DiscountExpiryDate;

            // Handle Product Sizes (Add new, Update existing, Delete removed)
            var submittedSizes = (product.Sizes ?? new List<ProductSize>())
                .Where(s => !string.IsNullOrWhiteSpace(s.SizeName))
                .ToList();

            var submittedIds = submittedSizes.Where(s => s.Id > 0).Select(s => s.Id).ToHashSet();

            // 1. Remove deleted sizes
            var sizesToRemove = dbProduct.Sizes.Where(s => !submittedIds.Contains(s.Id)).ToList();
            foreach (var sizeToRemove in sizesToRemove)
            {
                var relatedCartItems = await _context.CartItems.Where(c => c.ProductSizeId == sizeToRemove.Id).ToListAsync();
                foreach (var cartItem in relatedCartItems)
                {
                    cartItem.ProductSizeId = null;
                }
                _context.ProductSizes.Remove(sizeToRemove);
            }

            // 2. Update existing and insert new sizes
            var effectivePrice = dbProduct.BasePrice ?? 0;
            foreach (var submitted in submittedSizes)
            {
                if (submitted.Id > 0)
                {
                    var existing = dbProduct.Sizes.FirstOrDefault(s => s.Id == submitted.Id);
                    if (existing != null)
                    {
                        existing.SizeName = submitted.SizeName!.Trim();
                        existing.Price = effectivePrice;
                        existing.Sku = submitted.Sku;
                        existing.Stock = submitted.Stock;
                        existing.MinHeightCm = submitted.MinHeightCm;
                        existing.MaxHeightCm = submitted.MaxHeightCm;
                        existing.MinWeightKg = submitted.MinWeightKg;
                        existing.MaxWeightKg = submitted.MaxWeightKg;
                        existing.TrackInventory = submitted.TrackInventory;
                        existing.ContinueSellingWhenOutOfStock = submitted.ContinueSellingWhenOutOfStock;
                        existing.LastUpdatedOn = DateTime.UtcNow;
                    }
                }
                else
                {
                    dbProduct.Sizes.Add(new ProductSize
                    {
                        ProductId = dbProduct.Id,
                        SizeName = submitted.SizeName!.Trim(),
                        Price = effectivePrice,
                        Sku = submitted.Sku,
                        Stock = submitted.Stock,
                        MinHeightCm = submitted.MinHeightCm,
                        MaxHeightCm = submitted.MaxHeightCm,
                        MinWeightKg = submitted.MinWeightKg,
                        MaxWeightKg = submitted.MaxWeightKg,
                        TrackInventory = submitted.TrackInventory,
                        ContinueSellingWhenOutOfStock = submitted.ContinueSellingWhenOutOfStock,
                        CreatedOn = DateTime.UtcNow
                    });
                }
            }

            // Sync all sizes for this product to match BasePrice
            foreach (var s in dbProduct.Sizes)
            {
                s.Price = effectivePrice;
            }

            // Fallback BasePrice to first size if BasePrice not set and sizes exist
            if (!dbProduct.BasePrice.HasValue && dbProduct.Sizes.Any())
            {
                dbProduct.BasePrice = dbProduct.Sizes.First().Price;
            }

            // Handle Image Deletion
            if (deletedImageIds != null && deletedImageIds.Any())
            {
                var imagesToDelete = dbProduct.Images.Where(i => deletedImageIds.Contains(i.Id)).ToList();
                foreach (var img in imagesToDelete)
                {
                    _context.ProductImages.Remove(img);
                }
            }

            // Update existing image display orders
            if (imageOrders != null && imageOrders.Any())
            {
                foreach (var img in dbProduct.Images)
                {
                    if (imageOrders.TryGetValue(img.Id, out var order))
                    {
                        img.DisplayOrder = order;
                    }
                }
            }

            // Handle New General Images
            if (images != null && images.Count > 0)
            {
                var nextOrder = dbProduct.Images.Any() ? dbProduct.Images.Max(i => i.DisplayOrder) + 1 : 0;
                foreach (var file in images)
                {
                    var url = await _imageStorageService.UploadImageAsync(file);
                    if (!string.IsNullOrEmpty(url))
                    {
                        dbProduct.Images.Add(new ProductImage { ImageUrl = url, DisplayOrder = nextOrder++ });
                    }
                }
            }

            // Handle Color-Specific Images
            if (colorImages != null && colorImages.Count > 0)
            {
                foreach (var kvp in colorImages)
                {
                    var woodColorId = kvp.Key;
                    var file = kvp.Value;
                    if (file != null && file.Length > 0)
                    {
                        var url = await _imageStorageService.UploadImageAsync(file);
                        if (!string.IsNullOrEmpty(url))
                        {
                            var existingImg = dbProduct.Images.FirstOrDefault(i => i.WoodColorId == woodColorId);
                            if (existingImg != null)
                            {
                                existingImg.ImageUrl = url;
                            }
                            else
                            {
                                dbProduct.Images.Add(new ProductImage
                                {
                                    ImageUrl = url,
                                    WoodColorId = woodColorId,
                                    DisplayOrder = 0
                                });
                            }
                        }
                    }
                }
            }
            
            _context.Products.Update(dbProduct);
            await _context.SaveChangesAsync();
        }

        public async Task DeleteProductAsync(int id)
        {
            var product = await _context.Products.FindAsync(id);
            if (product != null)
            {
                // Soft Delete
                product.IsDeleted = true;
                _context.Products.Update(product);
                await _context.SaveChangesAsync();
            }
        }

        public async Task<IEnumerable<Product>> GetAllProductsAsync()
        {
            return await _context.Products
                .Include(p => p.Category)
                .Include(p => p.Images.OrderBy(i => i.DisplayOrder))
                    .ThenInclude(i => i.WoodColor)
                .Include(p => p.Sizes)
                .OrderBy(p => p.DisplayOrder)
                .ToListAsync();
        }

        public async Task<Product?> GetProductByIdAsync(int id)
        {
            return await _context.Products
                .Include(p => p.Category)
                .Include(p => p.Images.OrderBy(i => i.DisplayOrder))
                    .ThenInclude(i => i.WoodColor)
                .Include(p => p.Sizes)
                .FirstOrDefaultAsync(p => p.Id == id);
        }

        public async Task<IEnumerable<Product>> GetProductsByCategoryAsync(int categoryId)
        {
            return await _context.Products.Where(p => p.CategoryId == categoryId)
                                          .Include(p => p.Category)
                                          .Include(p => p.Images.OrderBy(i => i.DisplayOrder))
                                              .ThenInclude(i => i.WoodColor)
                                          .Include(p => p.Sizes)
                                          .OrderBy(p => p.DisplayOrder)
                                          .ToListAsync();
        }

        public async Task<int> BulkUpdatePricesForNoSizeProductsAsync()
        {
var productsWithoutSizes = await _context.Products
                .Include(p => p.Sizes)
                .Where(p => !p.Sizes.Any() && p.BasePrice.HasValue && !p.IsDeleted)
                .ToListAsync();

            int updated = 0;
            foreach (var product in productsWithoutSizes)
            {
                _context.ProductSizes.Add(new ProductSize
                {
                    ProductId = product.Id,
                    SizeName = "Default",
                    Price = product.BasePrice!.Value
                });
                updated++;
            }

            if (updated > 0)
                await _context.SaveChangesAsync();

            return updated;
        }

    }
}
