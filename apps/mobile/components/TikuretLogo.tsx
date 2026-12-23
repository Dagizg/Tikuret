import { SvgXml } from "react-native-svg";
import { tikuretLogoXml } from "./tikuret-logo-svg";

type Props = {
  width?: number;
  height?: number;
  color?: string;
  symbolOnly?: boolean;
};

const fullViewBox = 'viewBox="278.600000 72.400000 507.100000 832.600000"';
const symbolViewBox = 'viewBox="278.600000 72.400000 507.100000 700.000000"';

export function TikuretLogo({
  width = 240,
  height = 240,
  color = "#173d32",
  symbolOnly = false,
}: Props) {
  const targetViewBox = symbolOnly ? symbolViewBox : fullViewBox;
  const xml = tikuretLogoXml
    .replace('fill="#173d32"', `fill="${color}"`)
    .replace(fullViewBox, targetViewBox);

  return (
    <SvgXml
      xml={xml}
      width={width}
      height={height}
      accessibilityLabel="Tikuret"
    />
  );
}
