// Archived product fields are explicit identities in the source message's products list.
const fields = Object.freeze({
  title: 'title', displayed_price: 'price', merchant: 'merchants', rating: 'rating', review_count: 'num_reviews',
});
const productId = value => typeof value === 'string' && value.length <= 256 && /^turn\d+product\d+$/.test(value);

export function productFieldBinding(expr, env) {
  if (expr.expression !== 'binding' || expr.path.length !== 2) return null;
  const [id, field] = expr.path;
  return productId(id) && !Object.hasOwn(env, id) && Object.hasOwn(fields, field) ? {id, field} : null;
}

export function savedProducts(records, own, dataArray) {
  const products = Object.create(null), conflicts = new Set();
  let count = 0, remaining = 2_000_000;
  for (const record of records) {
    if (own(record, 'type') !== 'products') continue;
    const items = dataArray(own(record, 'products'), 256);
    if (!items) continue;
    for (const item of items) {
      if (++count > 1024) return undefined;
      const id = own(item, 'cite');
      if (!productId(id) || conflicts.has(id)) continue;
      const values = Object.create(null);
      for (const [field, key] of Object.entries(fields)) {
        const value = own(item, key);
        if ((typeof value === 'string' && value.length > 0 && value.length <= 2048) || Number.isFinite(value)) {
          values[field] = String(value);
          remaining -= values[field].length;
        }
      }
      if (remaining < 0) return undefined;
      const previous = products[id];
      if (previous && Object.keys(fields).some(key => previous[key] !== values[key])) {
        delete products[id];
        conflicts.add(id);
      } else if (Object.keys(values).length) products[id] = Object.freeze(values);
    }
  }
  return Object.keys(products).length ? Object.freeze(products) : undefined;
}
