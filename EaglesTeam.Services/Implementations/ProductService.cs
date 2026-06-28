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
        private readonly ICloudinaryService _cloudinaryService;

        public ProductService(IApplicationDbContext context, ICloudinaryService cloudinaryService)
        {
            _context = context;
            _cloudinaryService = cloudinaryService;
        }

        public async Task CreateProductAsync(Product product, Microsoft.AspNetCore.Http.IFormFileCollection? images)
        {
            if (images != null && images.Count > 0)
            {
                foreach (var file in images)
                {
                    var url = await _cloudinaryService.UploadImageAsync(file);
                    if (!string.IsNullOrEmpty(url))
                    {
                        product.Images.Add(new ProductImage { ImageUrl = url });
                    }
                }
            }

            _context.Products.Add(product);
            await _context.SaveChangesAsync();
        }

        public async Task UpdateProductAsync(Product product, Microsoft.AspNetCore.Http.IFormFileCollection? images, List<int>? deletedImageIds = null, Dictionary<int, int>? imageOrders = null)
        {
            // Promo fields are directly on Product - EF will handle update automatically
            // Model binding populates PromotionalPrice, OriginalPrice, DiscountExpiryDate from form
            // Handle Image Deletion
            if (deletedImageIds != null && deletedImageIds.Any())
            {
                var imagesToDelete = await _context.ProductImages.Where(i => deletedImageIds.Contains(i.Id)).ToListAsync();
                if (imagesToDelete.Any())
                {
                    _context.ProductImages.RemoveRange(imagesToDelete);
                }
            }

            // Update existing image display orders
            if (imageOrders != null && imageOrders.Any())
            {
                var existingImages = await _context.ProductImages.Where(i => i.ProductId == product.Id).ToListAsync();
                foreach (var img in existingImages)
                {
                    if (imageOrders.TryGetValue(img.Id, out var order))
                    {
                        img.DisplayOrder = order;
                        _context.ProductImages.Update(img);
                    }
                }
            }

            if (images != null && images.Count > 0)
            {
                 foreach (var file in images)
                {
                    var url = await _cloudinaryService.UploadImageAsync(file);
                    if (!string.IsNullOrEmpty(url))
                    {
                        // Enable change tracking for the product if not already attached, or just add to collection
                        // Since we passed 'product' which might be detached, we need to be careful.
                        // However, assuming 'product' is what we are updating.
                        // Safest is to add to the context directly if we have the ID.
                         _context.ProductImages.Add(new ProductImage { ImageUrl = url, ProductId = product.Id, DisplayOrder = 0 });
                    }
                }
            }
            
            _context.Products.Update(product);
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
                .Include(p => p.Sizes)
                .OrderBy(p => p.DisplayOrder)
                .ToListAsync();
        }

        public async Task<Product?> GetProductByIdAsync(int id)
        {
            return await _context.Products
                .Include(p => p.Category)
                .Include(p => p.Images.OrderBy(i => i.DisplayOrder))
                .Include(p => p.Sizes)
                .FirstOrDefaultAsync(p => p.Id == id);
        }

        public async Task<IEnumerable<Product>> GetProductsByCategoryAsync(int categoryId)
        {
            return await _context.Products.Where(p => p.CategoryId == categoryId)
                                          .Include(p => p.Category)
                                          .Include(p => p.Images.OrderBy(i => i.DisplayOrder))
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
