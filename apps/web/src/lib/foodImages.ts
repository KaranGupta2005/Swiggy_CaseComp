/**
 * Central mapping from dish IDs / category names / fuzzy dish titles
 * to verified photorealistic Indian food assets in /public/images/.
 */
export const FOOD_IMAGES: Record<string, string> = {
  "paneer-masala-katori": "/images/paneer-masala.jpg",
  "kadhai-paneer-katori": "/images/kadhai-paneer.jpg",
  "pindi-chole-katori": "/images/chole.jpg",
  "boondi-raita-cup": "/images/boondi-raita.jpg",
  "dahi-tadka-cup": "/images/curd-bowl.jpg",
  "masala-papad-pack": "/images/masala-papad.jpg",
  "crispy-aloo-jeera": "/images/aloo-jeera.jpg",
  "crispy-aloo-jeera-katori": "/images/aloo-jeera.jpg",
  "dal-makhani-katori": "/images/dal-makhani.jpg",
  "chilli-paneer-dry": "/images/chilli-paneer.jpg",
  "egg-bhurji-katori": "/images/paneer-masala.jpg",
  "butter-chicken-mini": "/images/butter-chicken.jpg",
  "full-deluxe-thali-dup": "/images/thali-hostel.jpg"
};

export function getDishImage(idOrName?: string | null, category?: string | null): string {
  if (idOrName && FOOD_IMAGES[idOrName]) {
    return FOOD_IMAGES[idOrName];
  }
  const text = `${idOrName || ""} ${category || ""}`.toLowerCase();
  if (/kadhai/.test(text)) return "/images/kadhai-paneer.jpg";
  if (/chilli|chili|potato/.test(text)) return "/images/chilli-paneer.jpg";
  if (/paneer|shahi/.test(text)) return "/images/paneer-masala.jpg";
  if (/chole|chana|rajma/.test(text)) return "/images/chole.jpg";
  if (/makhani|dal/.test(text)) return "/images/dal-makhani.jpg";
  if (/raita|boondi/.test(text)) return "/images/boondi-raita.jpg";
  if (/curd|dahi/.test(text)) return "/images/curd-bowl.jpg";
  if (/papad/.test(text)) return "/images/masala-papad.jpg";
  if (/aloo|jeera|dry/.test(text)) return "/images/aloo-jeera.jpg";
  if (/chicken/.test(text)) return "/images/butter-chicken.jpg";
  return "/images/paneer-masala.jpg";
}
