import Svg, { Circle, Ellipse, G, Path, Rect, Text as SvgText } from "react-native-svg";

type Props = {
  width?: number;
  height?: number;
};

export function TikuretLogo({ width = 240, height = 240 }: Props) {
  return (
    <Svg width={width} height={height} viewBox="0 0 768 768" accessibilityLabel="Tikuret">
      <Rect width="768" height="768" fill="#FFFFFF" />
      <G fill="none" stroke="#35205F" strokeLinecap="round" strokeLinejoin="round">
        <Circle cx="384" cy="270" r="217" strokeWidth="8" />
        <Path d="M239 390 C220 310 253 211 334 178 C404 149 472 176 509 232 C551 295 530 391 468 461 C416 519 329 550 265 489 C228 454 207 426 239 390Z" strokeWidth="8" />
        <Path d="M239 390 C239 328 228 268 270 216 C309 168 385 164 434 197 C486 232 508 302 493 368 C476 443 418 493 353 526 C315 545 283 548 265 527 C248 507 230 447 239 390Z" strokeWidth="8" />
        <Path d="M283 284 C303 271 327 270 347 281 C363 290 371 308 366 325" strokeWidth="7" />
        <Ellipse cx="325" cy="309" rx="38" ry="34" strokeWidth="7" />
        <Ellipse cx="325" cy="309" rx="18" ry="22" fill="#35205F" stroke="none" />
        <Path d="M414 295 C439 276 476 279 498 305 C510 319 511 339 504 357" strokeWidth="7" />
        <Ellipse cx="457" cy="332" rx="38" ry="34" strokeWidth="7" />
        <Ellipse cx="457" cy="332" rx="18" ry="22" fill="#35205F" stroke="none" />
        <Path d="M366 325 C353 369 347 407 338 432 C331 450 320 454 309 446 C326 458 337 463 349 449" strokeWidth="7" />
        <Path d="M315 446 C322 455 333 456 340 449" strokeWidth="5" />
        <Path d="M349 526 C358 555 357 578 355 606 C348 630 330 645 312 649 C287 654 266 650 253 661" strokeWidth="7" />
        <Path d="M421 499 C429 556 430 598 414 622 C396 649 360 659 331 647" strokeWidth="7" />
        <Path d="M314 541 C304 586 291 628 312 650" strokeWidth="6" />
        <Path d="M353 526 C353 561 348 597 355 606" strokeWidth="6" />
      </G>
      <Rect x="187" y="738" width="394" height="4" rx="2" fill="#35205F" />
      <SvgText x="384" y="718" textAnchor="middle" fill="#35205F" fontFamily="Noto Sans Ethiopic" fontSize="74" fontWeight="700">ትኩረት</SvgText>
      <SvgText x="384" y="763" textAnchor="middle" fill="#35205F" fontFamily="Arial" fontSize="28" letterSpacing="18">TIKURET</SvgText>
    </Svg>
  );
}
