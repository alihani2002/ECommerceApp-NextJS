using EaglesTeam.Core.Entities;
using EaglesTeam.Core.Interfaces;
using EaglesTeam.Infrastructure.Data;

namespace EaglesTeam.Infrastructure.Repositories
{
    public class UnitOfWork : IUnitOfWork
    {
        private readonly ApplicationDbContext _context;

        public UnitOfWork(ApplicationDbContext context)
        {
            _context = context;
        }

        public IBaseRepository<ApplicationUser> ApplicationUsers => new BaseRepository<ApplicationUser>(_context);

        public int Complete() => _context.SaveChanges();

        public void Dispose() => _context.Dispose();
    }
}
