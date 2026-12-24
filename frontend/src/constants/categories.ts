export interface CategoryItem {
  id: number;
  name: string;
}

/**
 * Backend không có GET /api/categories.
 * Danh mục mẫu cố định trong DB (ID 1..6).
 */
export const CATEGORIES: readonly CategoryItem[] = [
  { id: 1, name: 'Phở và bún' },
  { id: 2, name: 'Cơm' },
  { id: 3, name: 'Bánh mì' },
  { id: 4, name: 'Món chay' },
  { id: 5, name: 'Thức uống' },
  { id: 6, name: 'Tráng miệng' },
] as const;

const CATEGORY_MAP = new Map<number, string>(CATEGORIES.map((c) => [c.id, c.name]));

export function getCategoryName(categoryId: number): string {
  return CATEGORY_MAP.get(categoryId) ?? `Danh mục #${categoryId}`;
}

export const DEMO_PASSWORD = 'ByteMeDemo!2026';

export const DEMO_ACCOUNTS = [
  {
    role: 'CUSTOMER' as const,
    label: 'Khách hàng',
    email: 'an.customer@byteme.example',
    name: 'Nguyễn Hoàng An',
  },
  {
    role: 'EMPLOYEE' as const,
    label: 'Nhân viên',
    email: 'huong.employee@byteme.example',
    name: 'Nguyễn Minh Hương',
  },
  {
    role: 'ADMIN' as const,
    label: 'Quản trị viên',
    email: 'admin@byteme.example',
    name: 'Quản trị ByteMe',
  },
] as const;
