import type { ColorValue } from "react-native";
import Svg, { Circle, Path } from "react-native-svg";

type IconName = "home" | "learn" | "focus" | "progress" | "profile";

type Props = {
  name: IconName;
  color: ColorValue | null;
  size: number;
};

export function TabIcon({ name, color, size }: Props) {
  const shared = {
    fill: "none" as const,
    stroke: color,
    strokeWidth: 1.8,
    strokeLinecap: "round" as const,
    strokeLinejoin: "round" as const,
  };

  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" accessible={false}>
      {name === "home" && (
        <>
          <Path {...shared} d="m3.5 10 8.5-7 8.5 7" />
          <Path {...shared} d="M5.5 9v11h13V9M9.5 20v-6h5v6" />
        </>
      )}
      {name === "learn" && (
        <>
          <Path {...shared} d="M3.5 5.5c3.1-.7 6.1-.2 8.5 1.5v13c-2.4-1.7-5.4-2.2-8.5-1.5z" />
          <Path {...shared} d="M20.5 5.5c-3.1-.7-6.1-.2-8.5 1.5v13c2.4-1.7 5.4-2.2 8.5-1.5z" />
          <Path {...shared} d="M7 9h2M7 12h2m6-3h2m-2 3h2" />
        </>
      )}
      {name === "focus" && (
        <>
          <Circle {...shared} cx="12" cy="12" r="9" />
          <Path {...shared} d="M12 7v5l3.5 2M12 2v2" />
        </>
      )}
      {name === "progress" && (
        <>
          <Path {...shared} d="M4 19.5h16M5 16l5-5 3.5 3.5L20 7" />
          <Path {...shared} d="M15.5 7H20v4.5" />
        </>
      )}
      {name === "profile" && (
        <>
          <Circle {...shared} cx="12" cy="8" r="3.5" />
          <Path {...shared} d="M4.5 20c.7-3.4 3.5-5.5 7.5-5.5s6.8 2.1 7.5 5.5" />
        </>
      )}
    </Svg>
  );
}
