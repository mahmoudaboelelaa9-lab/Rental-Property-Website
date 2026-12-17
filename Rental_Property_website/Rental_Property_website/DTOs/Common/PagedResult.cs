namespace Rental_Property_website.DTOs.Common;

public class PagedResult<T>
{
    public List<T> Items { get; set; } = new();
    public int TotalCount { get; set; }
    public int Page { get; set; }
    public int PageNumber => Page;
    public int PageSize { get; set; }
    public int TotalPages => PageSize > 0 ? (int)Math.Ceiling(TotalCount / (double)PageSize) : 0;
    public bool HasPreviousPage => Page > 1;
    public bool HasNextPage => Page < TotalPages;

    public static PagedResult<T> Create(List<T> items, int totalCount, int page, int pageSize)
    {
        var safePageSize = Math.Clamp(pageSize, 1, PaginationParams.MaxPageSize);
        var safePage = Math.Max(1, page);
        return new PagedResult<T>
        {
            Items = items,
            TotalCount = totalCount,
            Page = safePage,
            PageSize = safePageSize
        };
    }
}
