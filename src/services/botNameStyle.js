import { logger } from '../utils/logger.js';
import botConfig from '../config/bot.js';

// Discord's per-server display-name styles are undocumented and may change.
// Current observed member shape: display_name_styles: { font_id, effect_id, colors }.
const BOT_NAME_STYLE = {
  display_name_font_id: 14, // Mainframe (Orbitron)
  display_name_effect_id: 2, // Gradient
  display_name_colors: [0x7C3AED, 0xC4B5FD] // Purple to lavender
};

export async function applyBotNameStyle(client, guild) {
  if (!client?.rest || !guild?.id) return false;

  try {
    const response = await client.rest.patch(`/guilds/${guild.id}/members/@me`, {
      body: BOT_NAME_STYLE
    });

    const matches =
      response?.display_name_font_id === BOT_NAME_STYLE.display_name_font_id &&
      response?.display_name_effect_id === BOT_NAME_STYLE.display_name_effect_id &&
      Array.isArray(response?.display_name_colors) &&
      response.display_name_colors.length === BOT_NAME_STYLE.display_name_colors.length &&
      response.display_name_colors.every((color, index) => color === BOT_NAME_STYLE.display_name_colors[index]);

    if (matches) {
      logger.info(`Verified configured brand display-name style in ${guild.name} (${guild.id}).`);
      return true;
    }

    logger.warn(
      `Discord did not return the expected display-name style fields for ${guild.name} (${guild.id}). Response: ${JSON.stringify({
        font: response?.display_name_font_id ?? null,
        effect: response?.display_name_effect_id ?? null,
        colors: response?.display_name_colors ?? null
      })}`
    );
    return false;
  } catch (error) {
    logger.warn(
      `Could not apply bot name style in ${guild.name} (${guild.id}): ${error.message}`
    );
    return false;
  }
}

export async function applyBotNameStyleToAllGuilds(client) {
  let applied = 0;
  let failed = 0;

  for (const guild of client.guilds.cache.values()) {
    if (await applyBotNameStyle(client, guild)) applied++;
    else failed++;
  }

  logger.info(`Bot name styling: verified in ${applied} guild(s), unconfirmed/failed in ${failed}.`);
  return { applied, failed };
}
