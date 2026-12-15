import { SvgXml } from "react-native-svg";
import { tikuretLogoXml } from "./tikuret-logo-svg";

type Props = {
  width?: number;
  height?: number;
  color?: string;
  symbolOnly?: boolean;
};

const fullViewBox = 'viewBox="0 0 1024.000000 1024.000000"';

export function TikuretLogo({
  width = 240,
  height = 240,
  color = "#173d32",
  symbolOnly = false,
}: Props) {
  const xml = tikuretLogoXml
    .replace('fill="#173d32"', `fill="${color}"`)
    .replace(
      fullViewBox,
      symbolOnly ? 'viewBox="0 0 1024.000000 910.000000"' : fullViewBox,
    );

  return (
    <SvgXml
      xml={xml}
      width={width}
      height={height}
      accessibilityLabel="Tikuret"
    />
  );
}
