using System.ComponentModel.DataAnnotations;

namespace EaglesTeam.Core.Entities
{
    public class Visitor
    {
        public int Id { get; set; }

        [Required]
        [MaxLength(100)]
        public string VisitorIdentifier { get; set; } = string.Empty;

        [Required]
        public DateTime VisitDate { get; set; }

        [MaxLength(50)]
        public string? IpAddress { get; set; }

        [MaxLength(500)]
        public string? UserAgent { get; set; }
    }
}
