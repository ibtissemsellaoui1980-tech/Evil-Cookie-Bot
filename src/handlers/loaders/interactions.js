import { readdir } from 'fs/promises';
import { join } from 'path';
import { fileURLToPath, pathToFileURL } from 'url';
import { dirname } from 'path';
import { logger } from '../../utils/logger.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = dirname(__filename);

const interactionTypes = ['buttons', 'selectMenus', 'modals'];

async function getAllInteractionFiles(directory, fileList = []) {
  const entries = await readdir(directory, { withFileTypes: true });

  for (const entry of entries) {
    const entryPath = join(directory, entry.name);

    if (entry.isDirectory()) {
      await getAllInteractionFiles(entryPath, fileList);
    } else if (entry.isFile() && entry.name.endsWith('.js')) {
      fileList.push(entryPath);
    }
  }

  return fileList.sort();
}

export default async function loadInteractions(client) {
  const interactionsPath = join(__dirname, '../../interactions');
  const failures = [];

  for (const type of interactionTypes) {
    const typePath = join(interactionsPath, type);
    let interactionFiles;

    try {
      interactionFiles = await getAllInteractionFiles(typePath);
    } catch (error) {
      if (error.code === 'ENOENT') {
        logger.debug(`No ${type} directory found, skipping...`);
        continue;
      }

      failures.push(`Unable to read ${type}: ${error.message}`);
      continue;
    }

    if (!client[type] || typeof client[type].set !== 'function') {
      failures.push(`Client collection "${type}" is missing or invalid`);
      continue;
    }

    let loadedCount = 0;

    for (const filePath of interactionFiles) {
      const relativePath = filePath.slice(interactionsPath.length + 1).replace(/\\/g, '/');

      try {
        const module = await import(pathToFileURL(filePath).href);
        const moduleExport = module.default;
        const interactions = Array.isArray(moduleExport) ? moduleExport : [moduleExport];

        if (interactions.length === 0 || interactions.some(interaction =>
          !interaction || typeof interaction.name !== 'string' || typeof interaction.execute !== 'function'
        )) {
          throw new Error('Module must export an interaction or an array of interactions with name and execute()');
        }

        for (const interaction of interactions) {
          if (client[type].has(interaction.name)) {
            throw new Error(`Duplicate interaction handler ID "${interaction.name}"`);
          }

          client[type].set(interaction.name, interaction);
          loadedCount += 1;
          logger.info(`Loaded ${type.slice(0, -1)}: ${interaction.name} (${relativePath.split('/').pop()})`);
        }
      } catch (error) {
        failures.push(`${relativePath}: ${error.message}`);
        logger.error(`Error loading interaction ${relativePath} in ${type}:`, error);
      }
    }

    logger.info(`Loaded ${loadedCount} ${type}`);
  }

  if (failures.length > 0) {
    throw new Error(`Interaction handler loading failed:\n- ${failures.join('\n- ')}`);
  }
}
