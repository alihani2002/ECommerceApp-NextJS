using Microsoft.EntityFrameworkCore;
using EaglesTeam.Core.Entities;

namespace EaglesTeam.Core.Interfaces
{
    public interface IApplicationDbContext
    {
        // Add DbSets here as needed, e.g.
        // DbSet<SomeEntity> SomeEntities { get; }

        int SaveChanges();
    }
}
