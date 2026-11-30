export function getPagination(input: { page?: number; limit?: number }) {
  const page = Math.max(input.page ?? 1, 1);
  const limit = Math.min(Math.max(input.limit ?? 20, 1), 100);
  return { page, limit, skip: (page - 1) * limit };
}

export function paginated<T>(items: T[], total: number, page: number, limit: number) {
  return { items, meta: { page, limit, total, totalPages: Math.ceil(total / limit) } };
}
