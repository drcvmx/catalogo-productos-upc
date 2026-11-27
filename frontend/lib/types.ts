export type Role = 'admin' | 'manager';

export type SessionUser = {
  username: string;
  role: Role;
};

export type JwtPayload = {
  sub?: string;
  username: string;
  role: Role;
};

export type Product = {
  id: string;
  upcDescription: string;
  upcCode: string;
  categoryCode: string;
  subCategoryCode: string;
  dateAdded: string;
  updatedDate: string;
  addedBy: string;
  modifiedBy: string;
};

export type Category = {
  categoryCode: string;
};

export type SubCategory = {
  categoryCode: string;
  subCategoryCode: string;
};

export type ApiErrorBody = {
  statusCode?: number;
  code?: number | string;
  message?: string | string[];
  detail?: unknown;
  [key: string]: unknown;
};