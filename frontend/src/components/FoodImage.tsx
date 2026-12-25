import { useState } from 'react';
import { Coffee, CakeSlice, Leaf, Sandwich, Soup, Utensils } from 'lucide-react';

interface FoodImageProps {
  src: string | null;
  alt: string;
  categoryId: number;
  className?: string;
}

const CATEGORY_THEME: Record<number, { bg: string; iconColor: string }> = {
  1: { bg: 'from-amber-100 to-orange-100', iconColor: 'text-orange-700/70' },
  2: { bg: 'from-orange-100 to-rose-100', iconColor: 'text-terracotta/80' },
  3: { bg: 'from-yellow-100 to-amber-100', iconColor: 'text-amber-700/70' },
  4: { bg: 'from-emerald-100 to-lime-100', iconColor: 'text-emerald-700/70' },
  5: { bg: 'from-sky-100 to-teal-100', iconColor: 'text-teal-700/70' },
  6: { bg: 'from-pink-100 to-orange-100', iconColor: 'text-rose-600/70' },
};

function CategoryIcon({ categoryId, className }: { categoryId: number; className?: string }) {
  switch (categoryId) {
    case 1:
      return <Soup className={className} />;
    case 2:
      return <Utensils className={className} />;
    case 3:
      return <Sandwich className={className} />;
    case 4:
      return <Leaf className={className} />;
    case 5:
      return <Coffee className={className} />;
    case 6:
      return <CakeSlice className={className} />;
    default:
      return <Utensils className={className} />;
  }
}

export function FoodImage({ src, alt, categoryId, className = '' }: FoodImageProps) {
  const [failed, setFailed] = useState(false);
  const trimmed = src?.trim() ?? '';
  const theme = CATEGORY_THEME[categoryId] ?? {
    bg: 'from-sand to-orange-50',
    iconColor: 'text-muted/60',
  };

  if (!trimmed || failed) {
    return (
      <div
        className={`flex items-center justify-center bg-gradient-to-br ${theme.bg} ${className}`}
        role="img"
        aria-label={alt}
      >
        <CategoryIcon categoryId={categoryId} className={`h-10 w-10 ${theme.iconColor}`} />
      </div>
    );
  }

  return (
    <img
      src={trimmed}
      alt={alt}
      loading="lazy"
      onError={() => setFailed(true)}
      className={`object-cover ${className}`}
    />
  );
}
