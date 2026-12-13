import { MEALS, mealLabel } from './api.js?v=3';

export function filterRecipes(recipes, { query = '', meal = '', duration = '', sort = 'default' }) {
  const q = query.trim().toLocaleLowerCase();
  const result = recipes.filter(recipe => {
    const text = [recipe.name, ...recipe.ingredients, recipe.cuisine || '', ...recipe.meal.map(mealLabel)].join(' ').toLocaleLowerCase();
    return (!q || text.includes(q)) && (!meal || recipe.meal.includes(meal)) && (!duration || recipe.time <= Number(duration));
  });
  if (sort === 'time-asc') result.sort((a,b) => a.time - b.time);
  if (sort === 'time-desc') result.sort((a,b) => b.time - a.time);
  if (sort === 'name') result.sort((a,b) => a.name.localeCompare(b.name, 'ru'));
  return result;
}

export function validateRecipe(values) {
  const name = values.name.trim();
  const time = Number(values.time), servings = Number(values.servings);
  const meal = Object.hasOwn(MEALS, values.meal) ? values.meal : 'Other';
  const split = text => text.split(/\r?\n/).map(x => x.trim()).filter(Boolean);
  const ingredients = split(values.ingredients), instructions = split(values.instructions);
  const errors = {};
  if (name.length < 2 || name.length > 80) errors.name = 'Введите название от 2 до 80 символов.';
  if (!Number.isInteger(time) || time < 1 || time > 720) errors.time = 'Укажите целое число от 1 до 720.';
  if (!Number.isInteger(servings) || servings < 1 || servings > 50) errors.servings = 'Укажите от 1 до 50 порций.';
  if (!ingredients.length || ingredients.length > 30 || ingredients.some(x => x.length > 200)) errors.ingredients = 'Добавьте 1–30 ингредиентов, до 200 символов в строке.';
  if (!instructions.length || instructions.length > 20 || instructions.some(x => x.length > 500)) errors.instructions = 'Добавьте 1–20 шагов, до 500 символов в строке.';
  return { errors, recipe: { name, time, servings, meal: [meal], ingredients, instructions, source: 'own', difficulty: '', cuisine: '', image: '', rating: null } };
}

export function debounce(fn, ms) {
  let timer;
  const run = (...args) => { clearTimeout(timer); timer = setTimeout(() => fn(...args), ms); };
  run.cancel = () => clearTimeout(timer);
  return run;
}
