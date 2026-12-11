// The config module's public surface (ADR 0091): its factory, and what builds its service.
import { configHandlers, type ConfigHandlers } from './handlers.ts';
import type { ConfigService } from './service.ts';

export { createConfigService, type ConfigService } from './service.ts';
export { defaultConfigValues, type ConfigValues } from './values.ts';

export interface ConfigModule {
  readonly handlers: ConfigHandlers;
}

export function createConfigModule(deps: { readonly service: ConfigService }): ConfigModule {
  return { handlers: configHandlers(deps.service) };
}
