INSERT INTO users (full_name, email, password_hash, role)
VALUES
  ('Shoes City Admin', 'admin@shoescity.com', '$2b$10$P4XWG1tROeQGvq8Q8TA4ZOwz2kbNULmRpgQh8cQG3slIpiV1Rc6dq', 'admin'),
  ('Demo Customer', 'customer@shoescity.com', '$2b$10$P4XWG1tROeQGvq8Q8TA4ZOwz2kbNULmRpgQh8cQG3slIpiV1Rc6dq', 'customer')
ON CONFLICT (email) DO NOTHING;

INSERT INTO categories (name, slug) VALUES
('Ladies Sandals', 'ladies-sandals'),
('Crocs & Clogs', 'crocs-clogs'),
('Sneakers', 'sneakers'),
('Men Casual', 'men-casual'),
('Slides', 'slides')
ON CONFLICT (slug) DO NOTHING;

WITH cat AS (SELECT id, slug FROM categories)
INSERT INTO products (category_id, name, slug, description, price, sale_price, material, featured)
VALUES
((SELECT id FROM cat WHERE slug='ladies-sandals'), 'Amani Flat Sandal', 'amani-flat-sandal', 'Comfortable everyday ladies sandal.', 1800, 1500, 'PU leather', TRUE),
((SELECT id FROM cat WHERE slug='crocs-clogs'), 'City Cloud Clog', 'city-cloud-clog', 'Lightweight clog designed for comfort.', 2200, 1999, 'EVA', TRUE),
((SELECT id FROM cat WHERE slug='sneakers'), 'Metro Run Sneaker', 'metro-run-sneaker', 'Affordable sneaker for daily wear.', 3200, 2899, 'Mesh', TRUE)
ON CONFLICT (slug) DO NOTHING;

INSERT INTO product_images (product_id, image_url, alt_text, sort_order)
SELECT id, '/images/product-placeholder.svg', name, 0 FROM products;
