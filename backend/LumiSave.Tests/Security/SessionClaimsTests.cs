using LumiSave.Application.Security;
using LumiSave.Domain.Entities;

namespace LumiSave.Tests.Security;

/// <summary>An access token is accepted only while the user is active and their security stamp is unchanged (FR-15).</summary>
public class SessionClaimsTests
{
    private static ApplicationUser User(bool active = true) => new() { IsActive = active, SecurityStamp = "stamp-1" };

    [Fact]
    public void Active_user_with_the_current_stamp_is_valid() => Assert.True(SessionClaims.IsValid(User(), "stamp-1"));

    [Fact]
    public void Deactivated_user_is_rejected() => Assert.False(SessionClaims.IsValid(User(active: false), "stamp-1"));

    [Fact]
    public void Token_from_before_a_role_change_is_rejected() => Assert.False(SessionClaims.IsValid(User(), "stamp-0"));

    [Theory]
    [InlineData(null)]
    [InlineData("")]
    public void Token_without_a_stamp_is_rejected(string? stamp) => Assert.False(SessionClaims.IsValid(User(), stamp));

    [Fact]
    public void Deleted_user_is_rejected() => Assert.False(SessionClaims.IsValid(null, "stamp-1"));
}
