/** Optional Host service contract. Templates are local code; only the connector can send their output. */
export const DIGITAL_EMPLOYEE_CARD_PRESETS_SERVICE = 'dingtalkBusinessCardPresets'

export interface DigitalEmployeeCardPreset {
  readonly id: string
  readonly title: string
  readonly description: string
  readonly schema: Readonly<Record<string, unknown>>
  readonly example: Readonly<Record<string, unknown>>
  render(data: unknown): unknown
}

export interface DigitalEmployeeCardPresetProvider {
  readonly version: 1
  readonly presets: readonly DigitalEmployeeCardPreset[]
}

export function digitalEmployeeCardPresets(provider: DigitalEmployeeCardPresetProvider | undefined) {
  return provider?.version === 1 && Array.isArray(provider.presets) ? provider.presets : []
}
