import { useState } from "react";
import { Image, StyleSheet, View } from "react-native";
import Svg, { Circle, Path, Rect } from "react-native-svg";
import { colors } from "@tikuret/design-tokens";

const palettes = [
  { background: colors.forestMuted, primary: colors.forest, secondary: colors.antiqueGold },
  { background: colors.terracottaMuted, primary: colors.terracotta, secondary: colors.forest },
  { background: colors.parchmentSubtle, primary: colors.cornflowerBlue, secondary: colors.turquoise },
  { background: colors.primarySubtle, primary: colors.forestLight, secondary: colors.terracottaLight },
];

const photos = [
  "photo-1499750310107-5fef28a66643",
  "photo-1498050108023-c5249f4df085",
  "photo-1506784983877-45594efa4cbe",
  "photo-1470770841072-f978cf4d019e",
  "photo-1538805060514-97d9cc17730c",
  "photo-1529156069898-49953e39b3ac",
  "photo-1534528741775-53994a69daeb",
  "photo-1464822759023-fed622ff2c3b",
];

type ModuleThumbnailProps = {
  order: number;
  width?: number;
  height?: number;
  borderRadius?: number;
};

export function ModuleThumbnail({
  order,
  width = 104,
  height = 104,
  borderRadius = 18,
}: ModuleThumbnailProps) {
  const palette = palettes[(Math.max(1, order) - 1) % palettes.length];
  const offset = ((Math.max(1, order) - 1) % 4) * 5;
  const photo = photos[(Math.max(1, order) - 1) % photos.length];
  const [imageFailed, setImageFailed] = useState(false);

  return (
    <View style={[styles.container, { width, height, borderRadius }]}>
      <Svg width={width} height={height} viewBox="0 0 104 104">
        <Rect width="104" height="104" rx={borderRadius} fill={palette.background} />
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
      {!imageFailed && (
        <Image
          source={{
            uri: `https://images.unsplash.com/${photo}?auto=format&fit=crop&w=${Math.round(width)}&h=${Math.round(height)}&q=80`,
          }}
          style={styles.image}
          resizeMode="cover"
          onError={() => setImageFailed(true)}
        />
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: { overflow: "hidden" },
  image: StyleSheet.absoluteFill,
});
