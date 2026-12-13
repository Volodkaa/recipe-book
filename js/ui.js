import { mealLabel, safeImage } from './api.js?v=3';

// All untrusted strings go through textContent; no HTML interpolation.
export function element(tag, className = '', text) {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text !== undefined) node.textContent = String(text);
  return node;
}
function action(label, className, name, id) {
  const button = element('button', `button ${className}`, label);
  button.type = 'button'; button.dataset.action = name;
  if (id) button.dataset.id = id;
  return button;
}
function photo(recipe, lazy = true) {
  const box = element('div', 'recipe-photo');
  const fallback = () => {
    box.replaceChildren(element('span', 'placeholder-mark', '🍴'), element('span', 'photo-label', recipe.source === 'own' ? 'МОЙ РЕЦЕПТ' : 'РЕЦЕПТ'));
  };
  const url = safeImage(recipe.image);
  if (url) {
    const image = element('img'); image.src = url; image.alt = recipe.name;
    if (lazy) image.loading = 'lazy';
    image.decoding = 'async'; image.addEventListener('error', fallback, { once: true }); box.append(image);
  } else fallback();
  return box;
}
function metadata(recipe) {
  const meta = element('p', 'meta');
  [recipe.time ? `◷ ${recipe.time} мин` : 'Время не указано', recipe.servings ? `${recipe.servings} порц.` : '', recipe.difficulty, Number.isFinite(recipe.rating) ? `★ ${recipe.rating.toFixed(1)}` : ''].filter(Boolean).forEach(t => meta.append(element('span', '', t)));
  return meta;
}
function favoriteButton(recipe, selected, compact = true) {
  const button = action(compact ? (selected ? '♥' : '♡') : (selected ? '♥ В избранном' : '♡ В избранное'), compact ? 'favorite-button' : 'secondary', 'favorite', recipe.id);
  if (compact) button.className = 'favorite-button';
  button.setAttribute('aria-pressed', String(selected));
  button.setAttribute('aria-label', `${selected ? 'Убрать из избранного' : 'В избранное'}: ${recipe.name}`);
  return button;
}
export function renderCards(grid, recipes, favorites) {
  const fragment = document.createDocumentFragment();
  const ids = new Set(favorites.map(x => x.id));
  for (const recipe of recipes) {
    const card = element('article', 'recipe-card'); card.dataset.recipeId = recipe.id;
    card.append(photo(recipe), favoriteButton(recipe, ids.has(recipe.id)));
    const content = element('div', 'card-content');
    content.append(element('span', 'card-kicker', recipe.meal.map(mealLabel).join(' · ')), element('h3', 'card-title', recipe.name), metadata(recipe));
    const actions = element('div', 'card-actions');
    actions.append(action('Смотреть рецепт →', 'secondary', 'detail', recipe.id));
    if (recipe.source === 'own') {
      actions.append(action('Изменить', 'secondary', 'edit', recipe.id), action('Удалить', 'quiet', 'delete', recipe.id));
    }
    content.append(actions); card.append(content); fragment.append(card);
  }
  grid.replaceChildren(fragment);
}
export function renderStatus(container, kind, title, description, button) {
  container.hidden = false;
  const fragment = document.createDocumentFragment();
  const icon = element('span', kind === 'loading' ? 'spinner' : 'status-icon', kind === 'loading' ? undefined : '🍴');
  icon.setAttribute('aria-hidden', 'true'); fragment.append(icon, element('h3', '', title), element('p', '', description));
  if (button) fragment.append(action(button.label, 'primary', button.action));
  container.replaceChildren(fragment);
}
export function renderOptions(select, options, includeAll = true) {
  const fragment = document.createDocumentFragment();
  const list = includeAll ? [['', 'Все блюда'], ...options] : options;
  for (const [value, label] of list) { const opt = element('option', '', label); opt.value = value; fragment.append(opt); }
  select.replaceChildren(fragment);
}
export function renderDetail(container, recipe, favorites) {
  const top = element('div', 'detail-top'); top.append(photo(recipe, false));
  const heading = element('div', 'detail-heading');
  heading.append(element('p','eyebrow', recipe.cuisine || (recipe.source === 'own' ? 'МОЙ РЕЦЕПТ' : recipe.meal.map(mealLabel).join(' · '))));
  const title = element('h2','',recipe.name); title.id='detail-title';
  heading.append(title, metadata(recipe), favoriteButton(recipe, favorites.some(x => x.id === recipe.id), false)); top.append(heading);
  const body = element('div','detail-body');
  const section = (title, items, listTag) => {
    const block=element('section'); block.append(element('h3','',title)); const list=element(listTag);
    items.forEach(text=>list.append(element('li','',text)));
    if (!items.length) block.append(element('p','muted','Нет данных.')); else block.append(list);
    return block;
  };
  body.append(section('Ингредиенты',recipe.ingredients,'ul'),section('Приготовление',recipe.instructions,'ol'));
  container.replaceChildren(top,body);
}
