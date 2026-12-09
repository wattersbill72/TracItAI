import { api } from '@/lib/api'

export type HoleOverrideType =
  | 'tee_under_repair'
  | 'temporary_green'
  | 'pin_not_in_normal_position'
  | 'hole_closed'
  | 'custom_note'

export const OVERRIDE_LABELS: Record<HoleOverrideType, string> = {
  tee_under_repair: 'Tee under repair',
  temporary_green: 'Temporary green',
  pin_not_in_normal_position: 'Pin not in normal position',
  hole_closed: 'Hole closed (mark as N/A)',
  custom_note: 'Custom note',
}

export interface HoleOverride {
  holeNumber: number
  type: HoleOverrideType
  note?: string
}

export const saveHoleOverrides = (sessionId: string, overrides: HoleOverride[]) =>
  api.post<{ session: { id: string; overrides: HoleOverride[] } }>(`/api/sessions/${sessionId}/hole-overrides`, { overrides })
