import Svg, { Circle, Path, Rect } from "react-native-svg";
import { colors } from "@tikuret/design-tokens";

const palettes = [
  { background: colors.forestMuted, primary: colors.forest, secondary: colors.antiqueGold },
  { background: colors.terracottaMuted, primary: colors.terracotta, secondary: colors.forest },
  { background: colors.parchmentSubtle, primary: colors.antiqueGold, secondary: colors.terracotta },
  { background: "#E5EBE1", primary: colors.forestLight, secondary: colors.terracottaLight },
];

export function ModuleThumbnail({ order }: { order: number }) {
  const palette = palettes[(Math.max(1, order) - 1) % palettes.length];
  const offset = ((Math.max(1, order) - 1) % 4) * 5;

  return (
    <Svg width={104} height={104} viewBox="0 0 104 104" accessible={false}>
      <Rect width="104" height="104" rx="18" fill={palette.background} />
      <Circle cx={72 - offset / 2} cy={38 + offset / 3} r="25" fill={palette.primary} opacity="0.88" />
      <Circle cx={34 + offset / 3} cy={70 - offset / 2} r="19" fill={palette.secondary} opacity="0.9" />
      <Path
        d={`M${18 + offset} 31 C34 18 53 18 76 31 M24 82 C42 67 62 68 84 80`}
        fill="none"
        stroke={colors.parchmentCard}
        strokeWidth="3"
        strokeLinecap="round"
        opacity="0.9"
      />
      <Circle cx="78" cy="78" r="5" fill={colors.parchmentCard} />
    </Svg>
  );
}
