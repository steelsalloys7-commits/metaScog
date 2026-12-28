import type { Channel2Scratchpad } from '../engine.ts';

export interface DiscordDispatchPayload {
  sessionId: string;
  channel1Vocal: string;
  channel2: Channel2Scratchpad;
  confidence: number;
  language: string;
  explicitConfirmation: boolean;
}

export interface DiscordDispatchResult {
  dispatched: boolean;
  dry_run: boolean;
  mode: 'live' | 'dry-run';
  status_code?: number;
  message: string;
  embed_preview: {
    username: string;
    content: string;
    embeds: Array<{
      title: string;
      description: string;
      color: number;
      fields: Array<{ name: string; value: string; inline?: boolean }>;
      footer: { text: string };
    }>;
  };
}

const ALLOWED_DISCORD_HOSTS = new Set(['discord.com', 'discordapp.com']);

export function validateDiscordWebhookUrl(rawUrl: string): URL {
  let parsed: URL;
  try {
    parsed = new URL(rawUrl);
  } catch {
    throw new Error('Configured DISCORD_WEBHOOK_URL is not a valid URL.');
  }
  if (parsed.protocol !== 'https:') {
    throw new Error('DISCORD_WEBHOOK_URL must use HTTPS.');
  }
  if (!ALLOWED_DISCORD_HOSTS.has(parsed.hostname.toLowerCase())) {
    throw new Error('DISCORD_WEBHOOK_URL host must be discord.com or discordapp.com.');
  }
  if (!parsed.pathname.startsWith('/api/webhooks/')) {
    throw new Error('DISCORD_WEBHOOK_URL path must start with /api/webhooks/.');
  }
  return parsed;
}

export function getDiscordStatus(): {
  configured: boolean;
  mode: 'live' | 'dry-run';
  has_bot_token: boolean;
} {
  const webhookUrl = (process.env.DISCORD_WEBHOOK_URL ?? '').trim();
  const hasBotToken = (process.env.DISCORD_BOT_TOKEN ?? '').trim().length > 0;
  let validWebhook = false;
  if (webhookUrl) {
    try {
      validateDiscordWebhookUrl(webhookUrl);
      validWebhook = true;
    } catch {
      validWebhook = false;
    }
  }
  return {
    configured: validWebhook,
    mode: validWebhook ? 'live' : 'dry-run',
    has_bot_token: hasBotToken,
  };
}

export function buildDiscordEmbed(payload: DiscordDispatchPayload) {
  const c2 = payload.channel2;
  const meta = c2.metareasoning_controller;
  const maze = c2.maze_topology_tracker;
  return {
    username: 'MetaEye-Void',
    content: payload.explicitConfirmation
      ? 'Sovereign-confirmed metacognition turn'
      : 'Metacognition turn update',
    embeds: [
      {
        title: `Session ${payload.sessionId.slice(0, 48)} (${payload.language})`,
        description: payload.channel1Vocal.slice(0, 2000),
        color: payload.explicitConfirmation ? 0x16a34a : 0x2563eb,
        fields: [
          { name: 'Active Mode', value: c2.active_mode, inline: true },
          { name: 'Maze Stage', value: maze.active_stage, inline: true },
          { name: 'Confidence', value: payload.confidence.toFixed(3), inline: true },
          { name: 'Tap-In State', value: c2.tap_in_protocol_state, inline: true },
          {
            name: "meta-d' / d'",
            value: `${meta.meta_efficiency_metric.toFixed(3)}${meta.rescue_anchor_active ? ' (Rescue Anchor)' : ''}`,
            inline: true,
          },
          { name: 'VoE Surprisal', value: `${meta.voe_surprisal_nats.toFixed(2)} nats`, inline: true },
        ],
        footer: {
          text: `Macros: ${c2.shorthand_macro_registry.length} · Parking Buffer: ${c2.act_r_buffer.parking_buffer.length}`,
        },
      },
    ],
  };
}

export async function dispatchToDiscord(
  payload: DiscordDispatchPayload,
): Promise<DiscordDispatchResult> {
  const embedPreview = buildDiscordEmbed(payload);
  const webhookUrl = (process.env.DISCORD_WEBHOOK_URL ?? '').trim();

  if (!webhookUrl) {
    return {
      dispatched: false,
      dry_run: true,
      mode: 'dry-run',
      message:
        'Preview generated in dry-run mode. Set DISCORD_WEBHOOK_URL in server secrets to deliver live messages.',
      embed_preview: embedPreview,
    };
  }

  let validatedUrl: URL;
  try {
    validatedUrl = validateDiscordWebhookUrl(webhookUrl);
  } catch (err) {
    return {
      dispatched: false,
      dry_run: true,
      mode: 'dry-run',
      message: err instanceof Error ? err.message : 'Invalid Discord webhook configuration.',
      embed_preview: embedPreview,
    };
  }

  const response = await fetch(validatedUrl.toString(), {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(embedPreview),
    redirect: 'error',
  });

  if (!response.ok) {
    return {
      dispatched: false,
      dry_run: false,
      mode: 'live',
      status_code: response.status,
      message: `Discord webhook returned HTTP ${response.status}.`,
      embed_preview: embedPreview,
    };
  }

  return {
    dispatched: true,
    dry_run: false,
    mode: 'live',
    status_code: response.status,
    message: 'Delivered dual-channel embed to Discord webhook.',
    embed_preview: embedPreview,
  };
}
