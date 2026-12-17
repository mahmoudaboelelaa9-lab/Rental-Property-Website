using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace Rental_Property_website.Migrations
{
    /// <inheritdoc />
    public partial class AddSpPropertySearch : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.Sql(@"
CREATE OR ALTER PROCEDURE [dbo].[sp_Property_Search]
    @District NVARCHAR(100) = NULL,
    @MinPrice DECIMAL(12, 2) = NULL,
    @MaxPrice DECIMAL(12, 2) = NULL,
    @MinRooms INT = NULL,
    @AmenityIDs NVARCHAR(MAX) = NULL
AS
BEGIN
    SET NOCOUNT ON;

    IF @MinPrice IS NOT NULL AND @MaxPrice IS NOT NULL AND @MinPrice > @MaxPrice
    BEGIN
        THROW 50059, N'Minimum price cannot be greater than maximum price.', 1;
    END;

    DECLARE @TrimmedDistrict NVARCHAR(100) = NULLIF(LTRIM(RTRIM(@District)), N'');
    DECLARE @TrimmedAmenityIDs NVARCHAR(MAX) = NULLIF(LTRIM(RTRIM(@AmenityIDs)), N'');

    DECLARE @ReqAmenities TABLE (
        [Amenity_ID] INT PRIMARY KEY
    );

    IF @TrimmedAmenityIDs IS NOT NULL
    BEGIN
        INSERT INTO @ReqAmenities ([Amenity_ID])
        SELECT DISTINCT parsed.[Amenity_ID]
        FROM (
            SELECT TRY_CAST(LTRIM(RTRIM([value])) AS INT) AS [Amenity_ID]
            FROM STRING_SPLIT(@TrimmedAmenityIDs, N',')
        ) parsed
        WHERE parsed.[Amenity_ID] IS NOT NULL
          AND parsed.[Amenity_ID] > 0;
    END;

    DECLARE @ReqAmenityCount INT = (SELECT COUNT(*) FROM @ReqAmenities);

    SELECT
        rp.[Property_ID] AS PropertyId,
        rp.[Landlord_ID] AS LandlordId,
        CONCAT(lu.[FName], N' ', lu.[LName]) AS LandlordName,
        lu.[UserName] AS LandlordUserName,
        lu.[Phone] AS LandlordPhone,
        rp.[Admin_ID] AS AdminId,
        rp.[Address] AS Address,
        rp.[District] AS District,
        rp.[Rooms_Count] AS RoomsCount,
        rp.[Bathrooms_Count] AS BathroomsCount,
        rp.[Size] AS Size,
        rp.[Price] AS Price,
        rp.[Max_Occupants] AS MaxOccupants,
        rp.[Status] AS [Status],
        rp.[Description] AS [Description],
        CAST(COALESCE(pr.[AvgRating], 0) AS DECIMAL(3, 2)) AS AvgRating,
        COALESCE(pr.[ReviewCount], 0) AS ReviewCount
    FROM [dbo].[Rental_Property] rp
    INNER JOIN [dbo].[Users] lu ON lu.[User_ID] = rp.[Landlord_ID]
    OUTER APPLY (
        SELECT
            CAST(AVG(CAST(r.[Rate] AS DECIMAL(10, 2))) AS DECIMAL(3, 2)) AS AvgRating,
            COUNT(*) AS ReviewCount
        FROM [dbo].[Property_Review] r
        WHERE r.[Property_ID] = rp.[Property_ID]
    ) pr
    WHERE rp.[Status] = N'Available'
      AND (@TrimmedDistrict IS NULL OR LOWER(rp.[District]) LIKE N'%' + LOWER(@TrimmedDistrict) + N'%')
      AND (@MinPrice IS NULL OR rp.[Price] >= @MinPrice)
      AND (@MaxPrice IS NULL OR rp.[Price] <= @MaxPrice)
      AND (@MinRooms IS NULL OR rp.[Rooms_Count] >= @MinRooms)
      AND (
          @ReqAmenityCount = 0
          OR (
              SELECT COUNT(DISTINCT pa.[Amenity_ID])
              FROM [dbo].[Property_Amenity] pa
              INNER JOIN @ReqAmenities req ON req.[Amenity_ID] = pa.[Amenity_ID]
              WHERE pa.[Property_ID] = rp.[Property_ID]
          ) = @ReqAmenityCount
      )
    ORDER BY AvgRating DESC, rp.[Price] ASC, rp.[Property_ID] DESC;
END;
");
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.Sql(@"DROP PROCEDURE IF EXISTS [dbo].[sp_Property_Search];");
        }
    }
}
