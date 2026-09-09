const fs = require('fs').promises;
const path = require('path');

// Конфигурируемые пути
// Для сетевых UNC путей используйте формат: "\\\\Server\\Share\\Path"
// Пример: "\\\\Home\\Archive\\Canon_Archive\\2025\\2025-12-28"
const CONFIG = {
  inputDir: './input',
  archiveDir: "\\\\Home\\Archive\\Canon_Archive\\2026",
  resultDir: './result'
};

/**
 * Нормализует путь, правильно обрабатывая UNC пути
 */
function normalizePath(dirPath) {
  if (!dirPath) return dirPath;
  
  // Если путь начинается с \\, это UNC путь - оставляем как есть
  // path.resolve может сломать UNC путь, поэтому используем path.normalize
  if (dirPath.startsWith('\\\\') || dirPath.startsWith('//')) {
    return path.normalize(dirPath.replace(/\//g, '\\'));
  }
  
  // Для обычных путей используем стандартную нормализацию
  return path.resolve(dirPath);
}

/**
 * Создает директорию, если она не существует
 */
async function ensureDirectoryExists(dirPath) {
  try {
    await fs.access(dirPath);
  } catch {
    await fs.mkdir(dirPath, { recursive: true });
    console.log(`Создана директория: ${dirPath}`);
  }
}

/**
 * Рекурсивно находит все папки с указанным именем
 */
async function findDirectories(rootDir, targetDirName) {
  const foundDirs = [];
  
  async function searchDir(currentDir) {
    try {
      const entries = await fs.readdir(currentDir, { withFileTypes: true });
      
      for (const entry of entries) {
        const fullPath = path.join(currentDir, entry.name);
        
        if (entry.isDirectory()) {
          if (entry.name === targetDirName) {
            foundDirs.push(fullPath);
          } else {
            // Рекурсивно ищем в подпапках
            await searchDir(fullPath);
          }
        }
      }
    } catch (error) {
      // Игнорируем ошибки доступа к папкам
      console.warn(`Не удалось прочитать директорию ${currentDir}:`, error.message);
    }
  }
  
  await searchDir(rootDir);
  return foundDirs;
}

/**
 * Ищет файл в папках "edit"
 */
async function findFileInEditDirs(fileName, editDirs) {
  for (const editDir of editDirs) {
    const filePath = path.join(editDir, fileName);
    try {
      await fs.access(filePath);
      return filePath; // Файл найден
    } catch {
      // Файл не найден в этой папке, продолжаем поиск
    }
  }
  return null; // Файл не найден ни в одной папке
}

/**
 * Копирует файл из источника в назначение
 */
async function copyFile(source, destination) {
  try {
    await fs.copyFile(source, destination);
    console.log(`Скопирован: ${path.basename(source)}`);
    return true;
  } catch (error) {
    console.error(`Ошибка при копировании ${path.basename(source)}:`, error.message);
    return false;
  }
}

/**
 * Форматирует время в читаемый вид
 */
function formatTime(ms) {
  if (ms < 1000) {
    return `${ms.toFixed(0)} мс`;
  } else if (ms < 60000) {
    return `${(ms / 1000).toFixed(2)} сек`;
  } else {
    const minutes = Math.floor(ms / 60000);
    const seconds = ((ms % 60000) / 1000).toFixed(2);
    return `${minutes} мин ${seconds} сек`;
  }
}

/**
 * Основная функция для обработки файлов
 */
async function processFiles() {
  const startTime = Date.now();
  console.log('=== Начало сканирования ===\n');
  
  try {
    // Проверяем и создаем директории
    await ensureDirectoryExists(CONFIG.resultDir);

    // Нормализуем путь к архивной папке (для поддержки UNC путей)
    const normalizedArchiveDir = normalizePath(CONFIG.archiveDir);
    
    // Проверяем доступность архивной папки
    try {
      await fs.access(normalizedArchiveDir);
      console.log(`Архивная папка доступна: ${normalizedArchiveDir}`);
    } catch (error) {
      console.error(`Ошибка доступа к архивной папке ${normalizedArchiveDir}:`, error.message);
      console.error('Убедитесь, что сетевая папка доступна и путь указан правильно.');
      process.exit(1);
    }
    
    // Находим все папки "edit" в archiveDir
    console.log(`Поиск папок "edit" в ${normalizedArchiveDir}...`);
    const scanStartTime = Date.now();
    const editDirs = await findDirectories(normalizedArchiveDir, 'edit');
    const scanTime = Date.now() - scanStartTime;
    console.log(`Найдено папок "edit": ${editDirs.length} (время сканирования: ${formatTime(scanTime)})`);
    
    if (editDirs.length === 0) {
      console.warn('Внимание: не найдено ни одной папки "edit" в archiveDir!');
    }

    // Читаем список файлов из input
    const inputFiles = await fs.readdir(CONFIG.inputDir);
    console.log(`Найдено файлов в input: ${inputFiles.length}`);

    let copiedCount = 0;
    let notFoundCount = 0;

    // Обрабатываем каждый файл
    for (const fileName of inputFiles) {
      const inputFilePath = path.join(CONFIG.inputDir, fileName);
      const resultFilePath = path.join(CONFIG.resultDir, fileName);

      // Проверяем, что это файл (а не директория)
      const inputStats = await fs.stat(inputFilePath);
      if (!inputStats.isFile()) {
        continue;
      }

      // Ищем файл в папках "edit"
      const foundFilePath = await findFileInEditDirs(fileName, editDirs);
      
      if (foundFilePath) {
        // Файл найден, копируем его
        const success = await copyFile(foundFilePath, resultFilePath);
        if (success) {
          copiedCount++;
        }
      } else {
        // Файл не найден в archive
        console.log(`Файл не найден в archive: ${fileName}`);
        notFoundCount++;
      }
    }

    const totalTime = Date.now() - startTime;
    
    console.log('\n=== Результаты ===');
    console.log(`Скопировано файлов: ${copiedCount}`);
    console.log(`Не найдено в archive: ${notFoundCount}`);
    console.log(`Всего обработано: ${inputFiles.length}`);
    console.log(`\nОбщее время выполнения: ${formatTime(totalTime)}`);

  } catch (error) {
    const totalTime = Date.now() - startTime;
    console.error('Ошибка при обработке файлов:', error.message);
    console.error(`Время до ошибки: ${formatTime(totalTime)}`);
    process.exit(1);
  }
}

// Запускаем программу
processFiles();