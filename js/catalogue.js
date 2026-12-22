/** Search, category filter and price sort for shop and category pages. */
import { CATEGORIES } from './product-data.mjs';

export function initCatalogue() {
  const grid = document.querySelector('[data-product-grid]');
  if (!grid) return { destroy() {} };

  const search = document.querySelector('[data-catalogue-search]');
  const category = document.querySelector('[data-catalogue-category]');
  const sort = document.querySelector('[data-catalogue-sort]');
  const count = document.querySelector('[data-product-count]');
  const empty = document.querySelector('[data-catalogue-empty]');
  const baseCategories = (grid.dataset.gridCategory || '').split(',').filter(Boolean);

  const params = new URLSearchParams(location.search);
  if (search && params.has('q')) search.value = params.get('q') || '';
  if (category && params.has('category')) category.value = params.get('category') || '';
  if (sort && params.has('sort')) sort.value = params.get('sort') || 'default';

  const apply = () => {
    const query = (search?.value || '').trim().toLowerCase();
    const selectedCategory = category?.value || '';
    const sortMode = sort?.value || 'default';
    const cards = Array.from(grid.querySelectorAll('.product-card'));

    const visible = cards.filter((card) => {
      if (baseCategories.length && !baseCategories.includes(card.dataset.category)) return false;
      if (selectedCategory && card.dataset.category !== selectedCategory) return false;
      if (!query) return true;
      const name = card.querySelector('[data-product-name]')?.textContent || '';
      const label = CATEGORIES[card.dataset.category] || card.dataset.category || '';
      return `${name} ${label}`.toLowerCase().includes(query);
    });

    visible.sort((a, b) => {
      if (sortMode === 'default') return 0;
      const pa = a.dataset.price === '' ? null : Number(a.dataset.price);
      const pb = b.dataset.price === '' ? null : Number(b.dataset.price);
      // Products without a price sort last in both directions.
      if (pa === null && pb === null) return 0;
      if (pa === null) return 1;
      if (pb === null) return -1;
      return sortMode === 'desc' ? pb - pa : pa - pb;
    });

    visible.forEach((card, index) => {
      card.hidden = false;
      grid.appendChild(card);
      card.style.order = String(index);
    });
    cards.filter((card) => !visible.includes(card)).forEach((card) => { card.hidden = true; });
    if (count) count.textContent = String(visible.length);
    if (empty) empty.hidden = visible.length > 0;
  };

  const onInput = () => apply();
  search?.addEventListener('input', onInput);
  category?.addEventListener('change', onInput);
  sort?.addEventListener('change', onInput);
  document.addEventListener('products:updated', onInput);
  apply();

  return {
    apply,
    destroy() {
      search?.removeEventListener('input', onInput);
      category?.removeEventListener('change', onInput);
      sort?.removeEventListener('change', onInput);
      document.removeEventListener('products:updated', onInput);
    },
  };
}
