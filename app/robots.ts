// Spec §11: hidden from search.
export default function robots() {
  return {
    rules: [{ userAgent: "*", disallow: "/" }],
  };
}
