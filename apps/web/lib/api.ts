const apiUrl = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:4000/api';
export async function getProducts(query = '') { const res = await fetch(`${apiUrl}/products${query ? `?${query}` : ''}`, { cache: 'no-store' }); return res.json(); }
export async function getProduct(slug: string) { const res = await fetch(`${apiUrl}/products/${slug}`, { cache: 'no-store' }); return res.json(); }
export async function getCategories() { const res = await fetch(`${apiUrl}/categories`, { cache: 'no-store' }); return res.json(); }
