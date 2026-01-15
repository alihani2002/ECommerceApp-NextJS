using EaglesTeam.Core.Entities;

namespace EaglesTeam.Core.Interfaces
{
    public interface IUnitOfWork : IDisposable
    {
        IBaseRepository<ApplicationUser> ApplicationUsers { get; }
        // Add other repositories here as needed

        int Complete();
    }
}
