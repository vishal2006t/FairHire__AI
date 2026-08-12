/** Canonical API envelope shared by every route handler and the web client. */
export interface ApiSuccess<T> {
  status: "success";
  message: string;
  data: T;
  timestamp: string;
}

export interface ApiFailure {
  status: "error";
  message: string;
  error: string;
  timestamp: string;
  requestId?: string;
}

export type ApiResponse<T> = ApiSuccess<T> | ApiFailure;

export interface PaginatedResult<T> {
  items: T[];
  total: number;
  page: number;
  limit: number;
  totalPages: number;
}
