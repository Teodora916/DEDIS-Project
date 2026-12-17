using LumiSave.Application.Mappings;
using LumiSave.Domain.Entities;

namespace LumiSave.Tests.Mappings;

/// <summary>Reviews are public, so only the first name and the last-name initial are shown.</summary>
public class ReviewMappingsTests
{
    [Theory]
    [InlineData("Teodora", "Ćorović", "Teodora Ć.")]
    [InlineData(" Ana ", "petrović", "Ana P.")]
    [InlineData("Marko", "", "Marko")]
    public void Author_name_hides_the_last_name(string first, string last, string expected)
        => Assert.Equal(expected, ReviewMappings.AuthorName(new ApplicationUser { FirstName = first, LastName = last }));
}
