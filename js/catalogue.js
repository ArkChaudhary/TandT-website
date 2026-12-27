/** Search, category filter and price sort for the shop page. */
import { CATEGORIES, createProductCard, categoryLabel } from './product-data.mjs';

export function initCatalogue(products, error = null) {
  const grid = document.querySelector('[data-product-grid]');
  if (!grid) return { destroy() {} };

  const search = document.querySelector('[data-catalogue-search]');
  const category = document.querySelector('[data-catalogue-category]');
  const sort = document.querySelector('[data-catalogue-sort]');
  const count = document.querySelector('[data-product-count]');
  const empty = document.querySelector('[data-catalogue-empty]');
  const loading = document.querySelector('[data-catalogue-loading]');
  const failure = document.querySelector('[data-catalogue-error]');
  const params = new URLSearchParams(location.search);
  const addCategoryOptions = () => {
    for (const key of new Set((products || []).map((product) => product.category))) {
      if (category && !category.querySelector(`option[value="${key}"]`)) {
        category.add(new Option(categoryLabel(key), key));
      }
    }
  };
  addCategoryOptions();
  if (search && params.has('q')) search.value = params.get('q') || '';
  if (category && params.has('category')) category.value = params.get('category') || '';
  if (sort && params.has('sort')) sort.value = params.get('sort') || 'default';

  if (loading) loading.hidden = true;
  if (error || !Array.isArray(products)) {
    grid.replaceChildren();
    if (failure) {
      failure.textContent = 'Products could not be loaded. Please try again later.';
      failure.hidden = false;
    }
    return { destroy() {} };
  }
  if (failure) failure.hidden = true;

  const apply = () => {
    const query = (search?.value || '').trim().toLowerCase();
    const selectedCategory = category?.value || '';
    const sortMode = sort?.value || 'default';
    const visible = products.filter((product) => {
      if (selectedCategory) {
        const categories = selectedCategory === 'home-decor'
          ? ['home-decor', 'puja']
          : [selectedCategory];
        if (!categories.includes(product.category)) return false;
      }
      if (!query) return true;
      const label = CATEGORIES[product.category] || product.category;
      return `${product.name} ${label} ${product.description}`.toLowerCase().includes(query);
    });

    if (sortMode !== 'default') {
      visible.sort((a, b) => {
        if (a.price == null && b.price == null) return 0;
        if (a.price == null) return 1;
        if (b.price == null) return -1;
        return sortMode === 'desc' ? b.price - a.price : a.price - b.price;
      });
    }

    const fragment = document.createDocumentFragment();
    visible.forEach((product) => fragment.appendChild(createProductCard(product, { showCategory: true })));
    grid.replaceChildren(fragment);
    if (count) count.textContent = String(visible.length);
    if (empty) empty.hidden = visible.length > 0;
  };

  const chips = document.querySelector('[data-category-chips]');
  const syncChips = () => chips?.querySelectorAll('button').forEach((chip) => {
    chip.setAttribute('aria-pressed', String(chip.dataset.value === category.value));
  });
  const renderChips = () => {
    if (!chips || !category) return;
    chips.replaceChildren(...Array.from(category.options, (option) => {
      const chip = document.createElement('button');
      chip.type = 'button';
      chip.className = 'chip';
      chip.dataset.value = option.value;
      chip.textContent = option.value ? option.textContent : 'All';
      chip.addEventListener('click', () => {
        category.value = option.value;
        category.dispatchEvent(new Event('change'));
      });
      return chip;
    }));
    syncChips();
  };
  renderChips();
  if (chips) category?.addEventListener('change', syncChips);

  search?.addEventListener('input', apply);
  category?.addEventListener('change', apply);
  sort?.addEventListener('change', apply);
  apply();

  return {
    apply,
    update(fresh) {
      products = fresh;
      addCategoryOptions();
      renderChips();
      apply();
    },
    destroy() {
      search?.removeEventListener('input', apply);
      category?.removeEventListener('change', apply);
      sort?.removeEventListener('change', apply);
    },
  };
}
