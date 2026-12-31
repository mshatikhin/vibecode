// Скопируйте в archive.local.mjs и укажите каталог с подпапками годов.
export const root = './archive'
export const extra = {} // Например, { '2026': ['./unsorted'] }
export const separateDays = [] // Даты YYYY-MM-DD с повторной нумерацией в разных сериях.
// При необходимости экспортируйте функцию models(folder, dirs), возвращающую массив имён.
