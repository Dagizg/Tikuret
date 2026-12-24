// Brand palette: teal scale (60%), neutrals, and accent colours.
export const palette = {
  primary100: "#004250",
  primary80: "#086375",
  primary60: "#6BA1AC",
  primary40: "#B5D0D6",
  neutral100: "#2A2638",
  neutral20: "#F2F2F7",
  neutral10: "#FFFFFF",
  turquoise: "#08BBB3",
  cornflowerBlue: "#287BBA",
  laserLemon: "#EDFF6F",
} as const;

export const colors = {
  // Brand scale
  primary: palette.primary100,
  primaryLight: palette.primary80,
  primarySubtle: palette.primary60,
  primaryMuted: palette.primary40,
  neutral: palette.neutral100,
  neutralMuted: palette.neutral20,
  surface: palette.neutral10,
  turquoise: palette.turquoise,
  cornflowerBlue: palette.cornflowerBlue,
  laserLemon: palette.laserLemon,

  // Legacy token names used by existing components
  forest: palette.primary100,
  forestLight: palette.primary80,
  forestMuted: palette.primary40,
  antiqueGold: palette.laserLemon,
  parchment: palette.neutral20,
  parchmentCard: palette.neutral10,
  parchmentSubtle: "#E4E4ED",
  parchmentBorder: "#D9D9E2",
  terracotta: palette.cornflowerBlue,
  terracottaLight: palette.turquoise,
  terracottaMuted: "#E4F0FA",
  terracottaBorder: "#A9C8E6",
  ink: palette.neutral100,
  inkMuted: "#5E5A70",
  // Answer feedback: green for a right answer, red for a wrong answer.
  success: "#1B7A4B",
  successMuted: "#E6F4EC",
  successBorder: "#A6D8BB",
  danger: "#B23A2E",
  dangerMuted: "#FBEBE8",
  dangerBorder: "#E9B8B0",
  white: palette.neutral10,
  supportingNeutral: palette.neutral20,
  logoPurple: palette.primary100,
} as const;

export const spacing = {
  xs: 4,
  sm: 8,
  md: 16,
  lg: 24,
  xl: 32,
} as const;

export const radii = {
  sm: 8,
  md: 16,
  lg: 24,
  pill: 999,
} as const;
