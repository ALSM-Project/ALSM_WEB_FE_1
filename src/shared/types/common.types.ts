export interface KeysetPaginationMeta {
  nextCursor: string | null;
  previousCursor: string | null;
  hasNextPage: boolean;
  hasPreviousPage: boolean;
}
export interface CursorPaginationParams { cursor?: string; limit?: number; search?: string; }
export interface PaginationParams { page: number; limit: number; search?: string; }
export interface ApiResponse<T> { success: boolean; data: T; message?: string; }