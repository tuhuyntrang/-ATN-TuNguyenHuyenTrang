export const parsePagination = (query = {}, defaultLimit = 10, maxLimit = 100) => {
  const rawPage = Number.parseInt(query.page, 10);
  const rawLimit = Number.parseInt(query.limit, 10);

  const page = Number.isNaN(rawPage) || rawPage < 1 ? 1 : rawPage;
  const limit =
    Number.isNaN(rawLimit) || rawLimit < 1
      ? defaultLimit
      : Math.min(rawLimit, maxLimit);
  const offset = (page - 1) * limit;

  return { page, limit, offset };
};

export const buildPaginationMeta = ({ page, limit, total }) => {
  const totalCount = Number(total) || 0;
  const totalPages = totalCount === 0 ? 0 : Math.ceil(totalCount / limit);

  return {
    page,
    limit,
    total: totalCount,
    totalPages,
  };
};

export default {
  parsePagination,
  buildPaginationMeta,
};
