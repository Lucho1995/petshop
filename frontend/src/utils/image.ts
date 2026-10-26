/**
 * Responsive image attributes. Unsplash URLs get a srcSet with modern formats
 * (auto=format serves WebP/AVIF); any other URL is returned untouched.
 */
export function responsiveImage(url: string, widths: number[] = [320, 480, 640, 960]) {
  let parsed: URL;
  try {
    parsed = new URL(url);
  } catch {
    return { src: url };
  }
  if (parsed.hostname !== "images.unsplash.com") return { src: url };

  const at = (w: number) => {
    const u = new URL(parsed);
    u.searchParams.set("w", String(w));
    u.searchParams.set("auto", "format");
    u.searchParams.set("q", "70");
    return u.toString();
  };
  return {
    src: at(widths[Math.floor(widths.length / 2)]!),
    srcSet: widths.map((w) => `${at(w)} ${w}w`).join(", "),
  };
}

const unsplash = (id: string) => `https://images.unsplash.com/${id}?fit=crop`;

/** Editorial photos used by the storefront layout. */
export const STORE_IMAGES = {
  heroDog: unsplash("photo-1587300003388-59208cc962cb"),
  bowl: unsplash("photo-1589924691995-400dc9ecc119"),
  cat: unsplash("photo-1574158622682-e40e69881006"),
  frenchie: unsplash("photo-1583511655857-d19b40a7a54e"),
  vetDog: unsplash("photo-1535930749574-1399327ce78f"),
};
