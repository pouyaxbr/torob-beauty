import { createElement } from "react";
import type { BeautyCategory } from "../../lib/beauty/catalog";
import glyphs from "./category-glyphs.json";
// Original open-source geometry; colours follow the interface tokens.
type Glyph = keyof typeof glyphs;
const icons: Record<BeautyCategory, Glyph> = {
  hair: "hair-dryer",
  nails: "nail-polish",
  makeup: "paint-brush",
  lashes: "eye-closed",
  skin: "drop",
  spa: "flower-lotus",
  medical: "syringe",
};
export default function CategoryIcon({
  category,
  size = 40,
}: {
  category: BeautyCategory;
  size?: number;
}) {
  const icon = glyphs[icons[category]];
  return (
    <svg
      className="beauty-category-icon"
      width={size}
      height={size}
      viewBox={`0 0 ${icon.size} ${icon.size}`}
      aria-hidden="true"
      focusable="false"
    >
      {icon.nodes.map((node, i) =>
        createElement(node.tag, { ...node.attrs, key: i }),
      )}
    </svg>
  );
}
