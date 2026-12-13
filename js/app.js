import { fetchRecipes, fallbackRecipes, MEALS, mealLabel } from './api.js?v=3';
import { readLibrary, writeLibrary } from './storage.js?v=3';
import { filterRecipes, validateRecipe, debounce } from './logic.js?v=3';
import { renderCards, renderStatus, renderOptions, renderDetail } from './ui.js?v=3';

const $ = id => document.getElementById(id);
const saved = readLibrary();
const state = { tab: 'catalog', catalog: fallbackRecipes(), favorites: saved.favorites, own: saved.own, load: 'idle', filters: { query: '', meal: '', duration: '', sort: 'default' } };
const grid = $('recipe-grid'), status = $('catalog-status'), detailDialog = $('detail-dialog'), editorDialog = $('editor-dialog'), deleteDialog = $('delete-dialog');
const form = $('recipe-form');
let editingId = null, deletingId = null, toastTimer;
const views = {
  catalog: ['ЛИЧНАЯ КНИГА РЕЦЕПТОВ', 'Что сегодня приготовим?', 'Открывай новые блюда, сохраняй любимые и собирай свою коллекцию рецептов.', 'ВДОХНОВЕНИЕ НА КАЖДЫЙ ДЕНЬ', 'Все рецепты'],
  favorites: ['ТВОЯ КОЛЛЕКЦИЯ', 'Любимые блюда', 'Все сохраненные рецепты в одном месте, даже без подключения к API.', 'СОХРАНЕННЫЕ РЕЦЕПТЫ', 'Избранное'],
  mine: ['ТВОЯ КОЛЛЕКЦИЯ', 'Моя книга рецептов', 'Собирай собственные рецепты, редактируй их и возвращайся к ним в любое время.', 'СОБСТВЕННЫЕ РЕЦЕПТЫ', 'Мои рецепты']
};
function warn(text) { const box = $('storage-warning'); box.textContent = text; box.hidden = !text; }
if (saved.warning) warn(saved.warning);
function notify(text) { clearTimeout(toastTimer); $('toast').textContent = text; $('toast').hidden = false; toastTimer = setTimeout(() => $('toast').hidden = true, 2800); }
function persist() {
  const ok = writeLibrary(state.favorites, state.own);
  if (!ok) warn('Не удалось сохранить данные. Изменения действуют до обновления страницы.');
  else warn('');
  return ok;
}
function collection() { return state.tab === 'catalog' ? state.catalog : state.tab === 'favorites' ? state.favorites : state.own; }
function findRecipe(id) { return [...state.own, ...state.catalog, ...state.favorites].find(recipe => recipe.id === id); }
function syncCounts() { $('fav-count').textContent = String(state.favorites.length); $('mine-count').textContent = String(state.own.length); }
function syncMeals() {
  const values = [...new Set(collection().flatMap(r => r.meal))].sort((a,b)=>mealLabel(a).localeCompare(mealLabel(b),'ru'));
  if (!values.includes(state.filters.meal)) state.filters.meal = '';
  renderOptions($('meal'), values.map(x=>[x,mealLabel(x)])); $('meal').value = state.filters.meal;
}
function render() {
  syncCounts();
  const isCatalog = state.tab === 'catalog';
  $('refresh').hidden = !isCatalog; $('refresh').disabled = state.load === 'loading';
  // Keep the reserve catalog usable during the request; never show a blank screen.
  const pending = isCatalog && (state.load === 'idle' || state.load === 'loading');
  $('filters').hidden = false;
  const notice = $('catalog-notice');
  notice.hidden = !(isCatalog && (pending || state.load === 'error'));
  notice.classList.toggle('is-loading', pending);
  $('catalog-notice-text').textContent = pending
    ? 'Загружаем актуальные рецепты… Пока доступна резервная подборка.'
    : 'Не удалось загрузить рецепты. Показана резервная подборка.';
  const all = collection(); const result = filterRecipes(all, state.filters);
  $('result-count').textContent = `Найдено: ${result.length} из ${all.length}`;
  status.hidden = Boolean(result.length); renderCards(grid,result,state.favorites);
  if (!result.length) {
    if (state.tab === 'mine' && !all.length) renderStatus(status,'empty','Здесь будут твои рецепты','Добавь первый рецепт в личную книгу.',{label:'Добавить рецепт',action:'add'});
    else if (state.tab === 'favorites' && !all.length) renderStatus(status,'empty','Пока нет любимых рецептов','Нажми на сердечко в каталоге, чтобы сохранить блюдо.',{label:'Открыть каталог',action:'catalog'});
    else if (!all.length) renderStatus(status,'empty','Каталог пуст','API не вернул рецептов. Попробуйте обновить каталог.',{label:'Обновить',action:'retry'});
    else renderStatus(status,'empty','Рецепты не найдены','Измените поисковый запрос или сбросьте фильтры.',{label:'Сбросить фильтры',action:'reset'});
  }
}
const delayedRender = debounce(render, 250);
function resetFilters(shouldRender = true) {
  delayedRender.cancel(); state.filters = { query:'', meal:'', duration:'', sort:'default' };
  $('query').value=''; $('duration').value=''; $('sort').value='default'; $('meal').value='';
  if (shouldRender) render();
}
function setView(tab) {
  state.tab = Object.hasOwn(views,tab) ? tab : 'catalog'; $('main').dataset.view=state.tab; resetFilters(false);
  const [kicker,title,description,sectionKicker,sectionTitle] = views[state.tab];
  $('page-kicker').textContent=kicker; $('page-title').textContent=title; $('page-description').textContent=description;
  $('section-kicker').textContent=sectionKicker; $('collection-title').textContent=sectionTitle;
  document.querySelectorAll('[data-tab]').forEach(a=>a.dataset.tab === state.tab ? a.setAttribute('aria-current','page') : a.removeAttribute('aria-current'));
  syncMeals(); render();
  if (state.tab==='catalog' && state.load==='idle') loadCatalog();
}
function navigate(tab) { if (location.hash === `#${tab}`) setView(tab); else location.hash=tab; }
async function loadCatalog() {
  if (state.load === 'loading') return; // suppress parallel duplicate requests
  state.load='loading'; render();
  try { state.catalog=await fetchRecipes(); state.load='ready'; }
  catch { state.catalog=fallbackRecipes(); state.load='error'; }
  syncMeals(); render();
}
function toggleFavorite(id) {
  const recipe=findRecipe(id); if(!recipe) return;
  const exists=state.favorites.some(x=>x.id===id);
  state.favorites=exists ? state.favorites.filter(x=>x.id!==id) : [...state.favorites,recipe];
  const ok=persist(); syncMeals(); render(); if(detailDialog.open) renderDetail($('detail-content'),recipe,state.favorites);
  notify(ok ? (exists ? 'Рецепт убран из избранного' : 'Рецепт сохранен в избранное') : 'Изменено только на время сеанса');
}
function openDetail(id) { const recipe=findRecipe(id); if(!recipe)return; renderDetail($('detail-content'),recipe,state.favorites); if(!detailDialog.open)detailDialog.showModal(); }
function clearErrors() {
  ['name','time','servings','ingredients','instructions'].forEach(key=>{ $(`error-${key}`).textContent=''; form.elements.namedItem(key).removeAttribute('aria-invalid'); });
  $('form-error').hidden=true; $('form-error').textContent='';
}
function openEditor(id=null) {
  editingId=id; form.reset(); clearErrors(); $('editor-title').textContent=id?'Редактировать рецепт':'Новый рецепт';
  $('save-recipe').textContent=id?'Сохранить изменения':'Сохранить рецепт';
  if(id) { const recipe=state.own.find(x=>x.id===id); if(!recipe)return;
    form.elements.name.value=recipe.name; form.elements.meal.value=recipe.meal[0]; form.elements.time.value=recipe.time; form.elements.servings.value=recipe.servings; form.elements.ingredients.value=recipe.ingredients.join('\n'); form.elements.instructions.value=recipe.instructions.join('\n'); }
  if(detailDialog.open)detailDialog.close(); editorDialog.showModal(); $('recipe-name').focus();
}
function saveRecipe(event) {
  event.preventDefault(); clearErrors();
  const values=Object.fromEntries(new FormData(form)); const { errors, recipe }=validateRecipe(values);
  if(Object.keys(errors).length) {
    Object.entries(errors).forEach(([key,message])=>{ $(`error-${key}`).textContent=message; form.elements.namedItem(key).setAttribute('aria-invalid','true'); });
    $('form-error').textContent='Проверьте выделенные поля.'; $('form-error').hidden=false;
    form.elements.namedItem(Object.keys(errors)[0]).focus(); return;
  }
  const wasEditing=Boolean(editingId);
  recipe.id=editingId || `own-${globalThis.crypto?.randomUUID?.() || `${Date.now()}-${Math.random().toString(36).slice(2)}`}`;
  if(wasEditing) { state.own=state.own.map(x=>x.id===recipe.id?recipe:x); state.favorites=state.favorites.map(x=>x.id===recipe.id?recipe:x); }
  else state.own=[recipe,...state.own];
  const ok=persist(); editorDialog.close(); form.reset(); navigate('mine');
  notify(ok ? (wasEditing?'Рецепт обновлен':'Рецепт добавлен') : 'Рецепт сохранен только на время сеанса');
}
function askDelete(id) {
  const recipe=state.own.find(x=>x.id===id); if(!recipe)return; deletingId=id;
  $('delete-description').textContent=`Рецепт «${recipe.name}» будет удален из твоей книги и избранного.`; deleteDialog.showModal();
}
function confirmDelete() {
  if(!deletingId)return;
  state.own=state.own.filter(x=>x.id!==deletingId); state.favorites=state.favorites.filter(x=>x.id!==deletingId);
  const ok=persist(); deletingId=null; deleteDialog.close(); syncMeals(); render(); notify(ok?'Рецепт удален':'Удалено только на время сеанса');
}
// Delegate actions; one listener handles dynamic cards and status buttons.
document.addEventListener('click', event=>{
  const close=event.target.closest('[data-close]'); if(close){$(close.dataset.close).close();return;}
  const button=event.target.closest('button[data-action]'); if(!button)return;
  const { action,id }=button.dataset;
  if(action==='detail')openDetail(id);
  if(action==='favorite')toggleFavorite(id);
  if(action==='edit')openEditor(id);
  if(action==='delete')askDelete(id);
  if(action==='retry')loadCatalog();
  if(action==='reset')resetFilters();
  if(action==='add')openEditor();
  if(action==='catalog')navigate('catalog');
});
$('query').addEventListener('input',event=>{state.filters.query=event.target.value;delayedRender();});
for(const key of ['meal','duration','sort']) $(key).addEventListener('change',event=>{delayedRender.cancel();state.filters[key]=event.target.value;render();});
$('filters').addEventListener('submit',event=>{event.preventDefault();delayedRender.cancel();render();});
$('reset-filters').addEventListener('click',()=>resetFilters()); $('refresh').addEventListener('click',loadCatalog);
$('add-recipe').addEventListener('click',()=>openEditor()); form.addEventListener('submit',saveRecipe);
$('confirm-delete').addEventListener('click',confirmDelete);
window.addEventListener('hashchange',()=>setView(location.hash.slice(1)));
renderOptions($('recipe-meal'),Object.entries(MEALS),false);
setView(location.hash.slice(1));
