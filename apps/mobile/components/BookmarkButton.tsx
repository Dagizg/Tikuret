import { Pressable, StyleSheet } from "react-native";
import Svg, { Path } from "react-native-svg";
import { colors } from "@tikuret/design-tokens";

type Props = {
  bookmarked: boolean;
  onPress: () => void;
  label: string;
  color?: string;
  size?: number;
  disabled?: boolean;
};

export function BookmarkButton({
  bookmarked,
  onPress,
  label,
  color = colors.forest,
  size = 24,
  disabled = false,
}: Props) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ selected: bookmarked, disabled }}
      disabled={disabled}
      hitSlop={10}
      onPress={onPress}
      style={styles.button}
    >
      <Svg width={size} height={size} viewBox="0 0 24 24">
        <Path
          d="M6 3h12a1 1 0 0 1 1 1v17l-7-4-7 4V4a1 1 0 0 1 1-1z"
          fill={bookmarked ? color : "none"}
          stroke={color}
          strokeWidth={2}
          strokeLinejoin="round"
        />
      </Svg>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  button: {
    padding: 4,
    alignItems: "center",
    justifyContent: "center",
  },
});
