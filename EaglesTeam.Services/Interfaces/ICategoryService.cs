using EaglesTeam.Core.Entities;

namespace EaglesTeam.Services.Interfaces
{
    public interface ICategoryService
    {
        Task<IEnumerable<Category>> GetAllCategoriesAsync();
        Task<Category?> GetCategoryByIdAsync(int id);
        Task CreateCategoryAsync(Category category);
        Task DeleteCategoryAsync(int id);
    }
}
