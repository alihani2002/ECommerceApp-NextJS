using EaglesTeam.Core.Entities;

namespace EaglesTeam.Services.Interfaces
{
    public interface ICategoryService
    {
        Task<IEnumerable<Category>> GetAllCategoriesAsync();
        Task<Category?> GetCategoryByIdAsync(int id);
        Task CreateCategoryAsync(Category category);
        Task UpdateCategoryAsync(Category category);
        Task<IEnumerable<Category>> GetAllCategoriesForAdminAsync();
        Task ToggleCategoryStatusAsync(int id);
        Task DeleteCategoryAsync(int id);
    }
}
