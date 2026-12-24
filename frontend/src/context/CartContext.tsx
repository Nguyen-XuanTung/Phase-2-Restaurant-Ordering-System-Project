import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from 'react';
import * as cartApi from '../api/cart';
import type { Cart } from '../api/types';
import { useAuth } from './AuthContext';

interface CartContextValue {
  cart: Cart | null;
  totalItemCount: number;
  loading: boolean;
  refreshCart: () => Promise<Cart | null>;
  addItem: (foodId: number, quantity: number) => Promise<Cart>;
  updateItem: (cartItemId: number, quantity: number) => Promise<Cart>;
  removeItem: (cartItemId: number) => Promise<Cart>;
  clearLocalCart: () => void;
}

const CartContext = createContext<CartContextValue | null>(null);

export function CartProvider({ children }: { children: ReactNode }) {
  const { user, isAuthenticated } = useAuth();
  const isCustomer = isAuthenticated && user?.role === 'CUSTOMER';

  const [cart, setCart] = useState<Cart | null>(null);
  const [loading, setLoading] = useState(false);

  const refreshCart = useCallback(async (): Promise<Cart | null> => {
    if (!isCustomer) {
      setCart(null);
      return null;
    }
    setLoading(true);
    try {
      const next = await cartApi.getCart();
      setCart(next);
      return next;
    } finally {
      setLoading(false);
    }
  }, [isCustomer]);

  useEffect(() => {
    if (!isCustomer) {
      setCart(null);
      return;
    }
    let cancelled = false;
    setLoading(true);
    cartApi
      .getCart()
      .then((next) => {
        if (!cancelled) setCart(next);
      })
      .catch(() => {
        // Lỗi tải giỏ hàng ban đầu (ví dụ 401 đã được AuthContext xử lý)
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [isCustomer, user?.id]);

  const addItem = useCallback(async (foodId: number, quantity: number): Promise<Cart> => {
    const next = await cartApi.addCartItem(foodId, quantity);
    setCart(next);
    return next;
  }, []);

  const updateItem = useCallback(async (cartItemId: number, quantity: number): Promise<Cart> => {
    const next = await cartApi.updateCartItem(cartItemId, quantity);
    setCart(next);
    return next;
  }, []);

  const removeItem = useCallback(async (cartItemId: number): Promise<Cart> => {
    const next = await cartApi.removeCartItem(cartItemId);
    setCart(next);
    return next;
  }, []);

  const clearLocalCart = useCallback(() => {
    setCart((prev) => (prev ? { ...prev, items: [] } : null));
  }, []);

  const totalItemCount = useMemo(() => {
    if (!cart) return 0;
    return cart.items.reduce((sum, item) => sum + item.quantity, 0);
  }, [cart]);

  return (
    <CartContext.Provider
      value={{
        cart,
        totalItemCount,
        loading,
        refreshCart,
        addItem,
        updateItem,
        removeItem,
        clearLocalCart,
      }}
    >
      {children}
    </CartContext.Provider>
  );
}

export function useCart(): CartContextValue {
  const ctx = useContext(CartContext);
  if (!ctx) {
    throw new Error('useCart must be used within CartProvider');
  }
  return ctx;
}
