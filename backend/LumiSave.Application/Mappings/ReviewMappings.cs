using LumiSave.Application.DTOs.Reviews;
using LumiSave.Domain.Entities;

namespace LumiSave.Application.Mappings;

public static class ReviewMappings
{
    /// <summary>Expects User to be loaded.</summary>
    public static ReviewDto ToDto(this Review r, Guid? currentUserId) => new()
    {
        Id = r.Id,
        AuthorName = AuthorName(r.User),
        Rating = r.Rating,
        Title = r.Title,
        Comment = r.Comment,
        IsVerifiedPurchase = r.IsVerifiedPurchase,
        CreatedAt = r.CreatedAt,
        IsMine = currentUserId == r.UserId
    };

    /// <summary>Only the first name and the initial of the last name are shown publicly.</summary>
    public static string AuthorName(ApplicationUser user)
    {
        var first = user.FirstName.Trim();
        var last = user.LastName.Trim();
        return last.Length == 0 ? first : $"{first} {char.ToUpperInvariant(last[0])}.";
    }
}
