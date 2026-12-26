import { useId } from "react";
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
  color = "#004250",
  symbolOnly = false,
}: Props) {
  const targetViewBox = symbolOnly ? symbolViewBox : fullViewBox;
  // Give each logo instance its own mask/clip ids. Shared ids collide when more
  // than one logo is mounted (for example, during navigation between screens).
  const instanceId = `t${useId().replace(/[^a-zA-Z0-9]/g, "")}`;
  const xml = tikuretLogoXml
    .replaceAll("tkrHairClip", `tkrHairClip${instanceId}`)
    .replaceAll("tkrHairMask", `tkrHairMask${instanceId}`)
    .replace('fill="#004250"', `fill="${color}"`)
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
