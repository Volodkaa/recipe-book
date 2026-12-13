// REST API: no key is required. All requests are read-only.
import { russianRecipes } from './recipes-ru.js?v=3';
export const API_URL = 'https://dummyjson.com/recipes?limit=10';

export const MEALS = {
  Breakfast: 'Завтрак', Lunch: 'Обед', Dinner: 'Ужин', Snack: 'Перекус',
  Dessert: 'Десерт', Appetizer: 'Закуска', Beverage: 'Напиток',
  'Side Dish': 'Гарнир', Other: 'Другое'
};
export const DIFFICULTIES = { Easy: 'Легко', Medium: 'Средне', Hard: 'Сложно' };
export const CUISINES = {Italian:'Итальянская', Asian:'Азиатская', American:'Американская', Mexican:'Мексиканская', Pakistani:'Пакистанская', Indian:'Индийская', Japanese:'Японская', Moroccan:'Марокканская', Korean:'Корейская', Greek:'Греческая', Thai:'Тайская', Turkish:'Турецкая', French:'Французская', Russian:'Русская', Brazilian:'Бразильская', Chinese:'Китайская', Mediterranean:'Средиземноморская', Lebanese:'Ливанская'};
export function mealLabel(value) { return MEALS[value] || value; }
export function safeImage(value) {
  try { const url = new URL(value); return url.protocol === 'https:' && url.hostname === 'cdn.dummyjson.com' ? url.href : ''; }
  catch { return ''; }
}
const strings = value => Array.isArray(value) ? value.filter(item => typeof item === 'string' && item.trim()).map(item => item.trim()) : [];
const minutes = value => Number.isFinite(Number(value)) ? Math.max(0, Number(value)) : 0;

export function normalizeRecipe(item) {
  if (!item || !Number.isInteger(item.id) || !russianRecipes[item.id] || typeof item.name !== 'string' || !item.name.trim()) return null;
  const translated = russianRecipes[item.id];
  return {
    id: `api-${item.id}`, source: 'api', name: translated.name,
    ingredients: translated.ingredients, instructions: translated.instructions,
    time: minutes(item.prepTimeMinutes) + minutes(item.cookTimeMinutes),
    servings: minutes(item.servings), difficulty: DIFFICULTIES[item.difficulty] || '',
    cuisine: CUISINES[item.cuisine] || '',
    meal: strings(item.mealType).filter(x => Object.hasOwn(MEALS,x)).length ? strings(item.mealType).filter(x => Object.hasOwn(MEALS,x)) : ['Other'],
    image: safeImage(item.image), rating: Number.isFinite(item.rating) ? item.rating : null,
  };
}

export async function fetchRecipes() {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 12000);
  try {
    const response = await fetch(API_URL, { signal: controller.signal, cache: 'no-store' });
    if (!response.ok) throw new Error(`HTTP ${response.status}`);
    const data = await response.json();
    if (!Array.isArray(data.recipes)) throw new Error('Некорректный ответ API');
    return data.recipes.map(normalizeRecipe).filter(Boolean);
  } finally { clearTimeout(timeout); }
}

// Резервные данные не выдаются за результат сетевого запроса.
export function fallbackRecipes() { return Object.values(russianRecipes).map(normalizeRecipe).filter(Boolean); }
