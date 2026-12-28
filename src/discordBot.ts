import {
  AuthEngine,
  LiveVoiceApiModule,
  MetacogAssistantEngine,
  type NeedleGeneration,
  generationLabel,
} from './engine.ts';

export class DiscordBotContext {
  constructor(
    public readonly metacog: MetacogAssistantEngine,
    public readonly liveVoice: LiveVoiceApiModule,
  ) {}

  handleDiscordTurn(
    discordUserId: string,
    channelId: string,
    utterance: string,
    language = 'EN',
    explicitConfirmation = false,
  ): {
    channel_1_vocal: string;
    channel_2_sidecar_json: string;
    requires_human_confirmation: boolean;
  } {
    const sessionId = `discord-${channelId}-${discordUserId}`;
    const result = this.metacog.processTurn(
      sessionId,
      utterance,
      language,
      0,
      false,
      explicitConfirmation,
    );

    const isRewrite = result.run_result.function_calls.some(
      (c) => c.name === 'manage_shorthand_macro',
    );
    if (isRewrite && !explicitConfirmation && result.requires_human_confirmation) {
      AuthEngine.evaluateAccess('SovereignI', true, false);
    }

    return {
      channel_1_vocal: result.channel_1_vocal,
      channel_2_sidecar_json: JSON.stringify(result.channel_2_scratchpad, null, 2),
      requires_human_confirmation: result.requires_human_confirmation,
    };
  }

  handleModelHotswap(generation: number, layers: number): {
    message: string;
    active_generation: NeedleGeneration;
    active_layers: number;
    switch_latency_micros: number;
  } {
    if (generation !== 2 && generation !== 3) {
      throw new Error(
        'Unsupported generation: choose 2 (Needle 2 14MB) or 3 (Needle 3 SAN)',
      );
    }
    const latencyUs = this.metacog.needle.hotSwap(generation, layers);
    return {
      message: `Hot-swapped active Cactus engine to ${generationLabel(generation)} (${layers}L) in ${latencyUs} us.`,
      active_generation: generation,
      active_layers: layers,
      switch_latency_micros: latencyUs,
    };
  }
}
