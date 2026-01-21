using EaglesTeam.Core.Entities;
using EaglesTeam.Core.Interfaces;

using EaglesTeam.Services.Interfaces;
using Microsoft.EntityFrameworkCore;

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

        public async Task UpdateProductAsync(Product product, Microsoft.AspNetCore.Http.IFormFileCollection? images)
        {
            // For now, simpler update. In real app, might need to handle deleting specific images.
            // Here we just add new ones if provided.
            
            if (images != null && images.Count > 0)
            {
                 foreach (var file in images)
                {
                    var url = await _cloudinaryService.UploadImageAsync(file);
                    if (!string.IsNullOrEmpty(url))
                    {
                        product.Images.Add(new ProductImage { ImageUrl = url, ProductId = product.Id });
                    }
                }
            }
            
            // If sizes are modified, they should be handled by the controller updating the entity's collection before passing here, 
            // or we might need explicit logic. For EF Core, if the collection is loaded and modified, Update will handle it.
            
            _context.Products.Update(product);
            await _context.SaveChangesAsync();
        }

        public async Task DeleteProductAsync(int id)
        {
            var product = await _context.Products.FindAsync(id);
            if (product != null)
            {
                _context.Products.Remove(product);
                await _context.SaveChangesAsync();
            }
        }

        public async Task<IEnumerable<Product>> GetAllProductsAsync()
        {
            return await _context.Products
                .Include(p => p.Category)
                .Include(p => p.Images)
                .Include(p => p.Sizes)
                .ToListAsync();
        }

        public async Task<Product?> GetProductByIdAsync(int id)
        {
            return await _context.Products
                .Include(p => p.Category)
                .Include(p => p.Images)
                .Include(p => p.Sizes)
                .FirstOrDefaultAsync(p => p.Id == id);
        }

        public async Task<IEnumerable<Product>> GetProductsByCategoryAsync(int categoryId)
        {
            return await _context.Products.Where(p => p.CategoryId == categoryId)
                                          .Include(p => p.Category)
                                          .Include(p => p.Images)
                                          .Include(p => p.Sizes)
                                          .ToListAsync();
        }
    }
}
