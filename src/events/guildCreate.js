import { Events } from 'discord.js';
import { logger } from '../utils/logger.js';
import { getGuildConfig, setGuildConfig } from '../services/config/guildConfig.js';
import { applyBotNameStyle } from '../services/botNameStyle.js';
import { registerGuildOverflowCommands } from '../handlers/loaders/commandLoader.js';

export default {
  name: Events.GuildCreate,
  async execute(guild, client) {
    try {
      logger.info('Bot joined guild', {
        event: 'guild.create',
        guildId: guild.id,
        guildName: guild.name,
        memberCount: guild.memberCount,
      });

      await applyBotNameStyle(client, guild);
      await registerGuildOverflowCommands(client, guild.id).catch(error => {
        logger.error(`Failed to register overflow slash commands in new guild ${guild.id}:`, error);
      });
      const config = await getGuildConfig(client, guild.id);
      await setGuildConfig(client, guild.id, config);
    } catch (error) {
      logger.error(`Error initializing guild ${guild?.id} on join:`, error);
    }
  },
};
