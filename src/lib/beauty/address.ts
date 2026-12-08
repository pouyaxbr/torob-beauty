const namedRoad = /^(?:خیابان|خ\.?\s|بلوار|کوچه|بزرگراه|اتوبان|آزادراه|گذر|نبش\s+خیابان)\s*/;
const street = /^(?:خیابان|خ\.?\s|بلوار|کوچه|بزرگراه|اتوبان|آزادراه|میدان|فلکه|گذر|چهارراه|چهاراه|نبش\s+خیابان)\s*/;
const detail = /^(?:پلاک|پ\.?\s*\d|طبقه|واحد|ساختمان|مجتمع|برج|کد مکانی|روب[هە]\s*روی|بالاتر|پایین|بین |جنب |بالای |نبش |طبق )/;

export function compactSalonAddress(address: string, neighborhood?: string): string {
  const clean = address.trim();
  if (!clean || /^(نامشخص|محدوده نامشخص)$/.test(clean)) return "محدوده نامشخص";
  const parts = clean.split(/[،,\n]+/).map(part => part.trim()).filter(Boolean);
  const city = parts[0]?.replace(/^شهر\s+/, "") === "تهران" ? parts.shift()! : "تهران";
  const area = parts.find(part => /^محدوده\s/.test(part))
    ?.replace(/^محدوده\s+/, "").replace(/\s*\([^)]*\)$/, "")
    || neighborhood || (parts.length > 1 && !street.test(parts[0]) && !detail.test(parts[0]) ? parts[0] : "");
  const road = parts.find(part => namedRoad.test(part)) || parts.find(part => street.test(part)) ||
    (area && parts.length > 1 ? parts.find(part => part !== area && !/^محدوده\s/.test(part) && !detail.test(part)) : "");
  return [city, area ? `محدوده ${area}` : "", road?.split(/\s+(?=پلاک|طبقه|واحد|روبروی|کد مکانی)/)[0]]
    .filter(Boolean).join("، ");
}
