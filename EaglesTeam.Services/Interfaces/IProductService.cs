using EaglesTeam.Core.Entities;

namespace EaglesTeam.Services.Interfaces
{
    public interface IProductService
    {
        Task<IEnumerable<Product>> GetAllProductsAsync();
        Task<IEnumerable<Product>> GetProductsByCategoryAsync(int categoryId);
        Task<Product?> GetProductByIdAsync(int id);
        Task CreateProductAsync(Product product, Microsoft.AspNetCore.Http.IFormFileCollection? images, IDictionary<int, Microsoft.AspNetCore.Http.IFormFile>? colorImages = null);
        Task UpdateProductAsync(Product product, Microsoft.AspNetCore.Http.IFormFileCollection? images, List<int>? deletedImageIds = null, Dictionary<int, int>? imageOrders = null, IDictionary<int, Microsoft.AspNetCore.Http.IFormFile>? colorImages = null);
        Task DeleteProductAsync(int id);
        Task<int> BulkUpdatePricesForNoSizeProductsAsync();
    }
}
