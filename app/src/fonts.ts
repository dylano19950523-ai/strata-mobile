// Font registration + weight→family helpers.
//
// React Native does NOT synthesize weights for custom fonts: each weight is its
// own family. We register the exact weights the design uses and expose helpers
// that map a numeric weight to the correct loaded family name.
//
//  · Noto Sans SC  — CJK body text (400 / 500 / 700)
//  · Noto Serif SC — STRATA wordmark + asset headings (600 / 700)
//  · IBM Plex Mono — tabular numerals everywhere (400 / 500 / 600)

// Fonts are vendored under assets/fonts/ so the bundle contains exactly these
// eight files. Noto Serif SC is pre-subset to the glyphs the UI renders
// (headings/wordmark); Noto Sans SC is full because it renders arbitrary
// user-typed CJK in the AI box.
import NotoSansSC_400Regular from '../assets/fonts/NotoSansSC_400Regular.ttf'
import NotoSansSC_500Medium from '../assets/fonts/NotoSansSC_500Medium.ttf'
import NotoSansSC_700Bold from '../assets/fonts/NotoSansSC_700Bold.ttf'
import NotoSerifSC_600SemiBold from '../assets/fonts/NotoSerifSC_600SemiBold.ttf'
import NotoSerifSC_700Bold from '../assets/fonts/NotoSerifSC_700Bold.ttf'
import IBMPlexMono_400Regular from '../assets/fonts/IBMPlexMono_400Regular.ttf'
import IBMPlexMono_500Medium from '../assets/fonts/IBMPlexMono_500Medium.ttf'
import IBMPlexMono_600SemiBold from '../assets/fonts/IBMPlexMono_600SemiBold.ttf'

// Map passed to useFonts() / Font.loadAsync(): family name → bundled asset.
export const FONT_MAP = {
  NotoSansSC_400Regular,
  NotoSansSC_500Medium,
  NotoSansSC_700Bold,
  NotoSerifSC_600SemiBold,
  NotoSerifSC_700Bold,
  IBMPlexMono_400Regular,
  IBMPlexMono_500Medium,
  IBMPlexMono_600SemiBold,
}

export type SansWeight = 400 | 500 | 600 | 700
export type SerifWeight = 600 | 700
export type MonoWeight = 400 | 500 | 600

// Sans has no 600 in the package; 600 collapses to Bold (matches how the
// prototype's 600 sans headings read on-screen).
export function sans(weight: SansWeight = 400): string {
  switch (weight) {
    case 500:
      return 'NotoSansSC_500Medium'
    case 600:
    case 700:
      return 'NotoSansSC_700Bold'
    default:
      return 'NotoSansSC_400Regular'
  }
}

export function serif(weight: SerifWeight = 600): string {
  return weight >= 700 ? 'NotoSerifSC_700Bold' : 'NotoSerifSC_600SemiBold'
}

export function mono(weight: MonoWeight = 400): string {
  switch (weight) {
    case 600:
      return 'IBMPlexMono_600SemiBold'
    case 500:
      return 'IBMPlexMono_500Medium'
    default:
      return 'IBMPlexMono_400Regular'
  }
}
