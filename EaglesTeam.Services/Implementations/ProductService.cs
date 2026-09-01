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
                foreach (var file in images)
                {
                    var url = await _imageStorageService.UploadImageAsync(file);
                    if (!string.IsNullOrEmpty(url))
                    {
                        product.Images.Add(new ProductImage { ImageUrl = url });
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

            _context.Products.Add(product);
            await _context.SaveChangesAsync();
        }

        public async Task UpdateProductAsync(Product product, Microsoft.AspNetCore.Http.IFormFileCollection? images, List<int>? deletedImageIds = null, Dictionary<int, int>? imageOrders = null, IDictionary<int, Microsoft.AspNetCore.Http.IFormFile>? colorImages = null)
        {
            var dbProduct = await _context.Products.Include(p => p.Images).FirstOrDefaultAsync(p => p.Id == product.Id);
            if (dbProduct == null) return;

            dbProduct.Name = product.Name;
            dbProduct.Description = product.Description;
            dbProduct.Stock = product.Stock;
            dbProduct.ShippingPrice = product.ShippingPrice;
            dbProduct.BasePrice = product.BasePrice;
            dbProduct.CategoryId = product.CategoryId;
            dbProduct.DisplayOrder = product.DisplayOrder;
            dbProduct.RequiresWoodColor = product.RequiresWoodColor;
            dbProduct.DiscountPercentage = product.DiscountPercentage;
            dbProduct.DiscountExpiryDate = product.DiscountExpiryDate;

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
                foreach (var file in images)
                {
                    var url = await _imageStorageService.UploadImageAsync(file);
                    if (!string.IsNullOrEmpty(url))
                    {
                        dbProduct.Images.Add(new ProductImage { ImageUrl = url, DisplayOrder = 0 });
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
