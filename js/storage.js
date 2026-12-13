// Only recipe data is stored, never credentials. Storage is scoped to this origin.
export const STORAGE_KEY = 'recipeBook.v1';
function isRecipe(value, source) {
  return value && typeof value.id === 'string' && value.source === source &&
    typeof value.name === 'string' && value.name.trim() && Array.isArray(value.meal) &&
    value.meal.every(x => typeof x === 'string') && Array.isArray(value.ingredients) &&
    value.ingredients.every(x => typeof x === 'string') && Array.isArray(value.instructions) &&
    value.instructions.every(x => typeof x === 'string') && Number.isFinite(value.time) && Number.isFinite(value.servings);
}
export function readLibrary() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return { favorites: [], own: [], warning: '' };
    const data = JSON.parse(raw);
    if (!data || !Array.isArray(data.favorites) || !Array.isArray(data.own)) throw new Error('Invalid storage');
    const own = data.own.filter(x => isRecipe(x, 'own'));
    const favorites = data.favorites.filter(x => isRecipe(x, 'api') || isRecipe(x, 'own')).filter(x => x.source !== 'own' || own.some(r => r.id === x.id));
    return { favorites, own, warning: '' };
  } catch { return { favorites: [], own: [], warning: 'Не удалось прочитать сохраненные данные. Проверьте доступ к хранилищу браузера.' }; }
}
export function writeLibrary(favorites, own) {
  try { localStorage.setItem(STORAGE_KEY, JSON.stringify({ favorites, own })); return true; }
  catch { return false; }
}
