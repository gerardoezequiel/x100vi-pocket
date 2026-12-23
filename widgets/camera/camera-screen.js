/*
 * X100VI Pocket widget: cameraScreen. What the camera's screen tells you: the shooting screen (your daytime setup)
 * and the playback screen. Tap any item: one line first, details on "More".
 *
 *   PocketWidgets.cameraScreen.mount(el, {
 *     screen: 'shoot' | 'play',       first screen (default 'shoot')
 *     item: 's-A',                    item selected at start
 *     onProgress: fn(seen, total),    called when the explored count changes (kept on the phone)
 *     onDone: fn                      called once with { correct: true } after 8 items explored
 *   }) -> { destroy() }
 *
 * Drawing: art/ui/ui-shooting.svg (original, generated into this file by /tmp/x100vi-cam-work/gen_body.py).
 * Item names: the official manual text (about_this_camera__display.txt, playback__display.txt,
 * first_step__battery_level.txt). Values and advice: FACTS.md 2, 3, 4, 5, 8, 10, 13, 14 and pages 02, 05, 09.
 */
(function () {
  'use strict';
  var here = document.currentScript && document.currentScript.src;
  var BASE = new URL('.', here || location.href).href;
  var mq = window.matchMedia ? window.matchMedia('(prefers-reduced-motion: reduce)') : null;
  function reduced() { return !!(mq && mq.matches); }
  function esc(s) { return String(s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); }

  /* GEN:BEGIN */
  var SHOOT_ART = " <defs><clipPath id=\"w-cameraScreen-clip\"><rect x=\"66\" y=\"68\" width=\"728\" height=\"484\" rx=\"12\"/></clipPath></defs> <rect x=\"64\" y=\"66\" width=\"732\" height=\"488\" rx=\"14\" fill=\"#4B5563\" stroke=\"#1F2937\" stroke-width=\"4\"/> <g clip-path=\"url(#w-cameraScreen-clip)\"> <rect x=\"64\" y=\"66\" width=\"732\" height=\"330\" rx=\"0\" fill=\"#8792A3\" stroke=\"none\" stroke-width=\"3\"/> <path d=\"M64 66L330 66L420 396L64 396z\" fill=\"#6B7688\" stroke=\"none\" stroke-width=\"3\" stroke-linejoin=\"round\" stroke-linecap=\"round\" /> <rect x=\"64\" y=\"396\" width=\"732\" height=\"160\" rx=\"0\" fill=\"#5A6475\" stroke=\"none\" stroke-width=\"3\"/> <path d=\"M184 396V296.2C178.5 287 178.5 263 178.5 257.5C178.5 224.4 211.6 215.2 230 206C248.4 215.2 281.5 224.4 281.5 257.5C281.5 263 281.5 287 276 296.2V396z\" fill=\"#4B5563\" stroke=\"none\" stroke-width=\"3\" stroke-linejoin=\"round\" stroke-linecap=\"round\" /> <g transform=\"translate(520 333.4) scale(-190 190)\"><path d=\"M 0.0496 -0.315 L 0.1058 -0.1706 A 0.04 0.04 0 0 1 0.0316 -0.1406 L -0.0283 -0.2836 A 0.042 0.042 0 1 1 0.0496 -0.315 z\" fill=\"#374151\"/><path d=\"M 0.0971 -0.1841 L 0.2021 -0.0771 A 0.036 0.036 0 0 1 0.1521 -0.0254 L 0.0415 -0.1266 A 0.04 0.04 0 1 1 0.0971 -0.1841 z\" fill=\"#374151\"/><path d=\"M 0.1883 -0.0668 L 0.2046 -0.0537 A 0.021 0.021 0 1 1 0.1756 -0.0237 L 0.162 -0.0396 A 0.019 0.019 0 0 1 0.1883 -0.0668 z\" fill=\"#CBD5E1\"/><path d=\"M -0.0461 0.2444 L -0.1937 0.414 A 0.022 0.022 0 0 1 -0.2279 0.3864 L -0.0927 0.2067 A 0.03 0.03 0 1 1 -0.0461 0.2444 z\" fill=\"#CBD5E1\"/><path d=\"M -0.2047 0.3866 L -0.1511 0.4213 A 0.017 0.017 0 0 1 -0.1657 0.4517 L -0.2263 0.4313 A 0.025 0.025 0 1 1 -0.2047 0.3866 z\" fill=\"#374151\"/><path d=\"M 0.128 0.2042 L 0.1936 0.4193 A 0.022 0.022 0 0 1 0.152 0.4336 L 0.0713 0.2238 A 0.03 0.03 0 1 1 0.128 0.2042 z\" fill=\"#CBD5E1\"/><path d=\"M 0.1688 0.4091 L 0.2375 0.421 A 0.017 0.017 0 0 1 0.2355 0.4547 L 0.166 0.4587 A 0.025 0.025 0 1 1 0.1688 0.4091 z\" fill=\"#374151\"/><path d=\"M -0.0475 -0.2998 C -0.075 -0.1 -0.2503 0.1557 -0.2503 0.3557 Q -0.0214 0.3807 0.2076 0.3557 C 0.2076 0.1557 0.07 -0.1 0.0665 -0.2998 z\" fill=\"#374151\"/><path d=\"M 0.0724 -0.293 L 0.0599 -0.0173 A 0.06 0.06 0 0 1 -0.06 -0.0218 L -0.0515 -0.2977 A 0.062 0.062 0 1 1 0.0724 -0.293 z\" fill=\"#374151\"/><path d=\"M -0.0153 -0.3326 L -0.0063 -0.418 A 0.03 0.03 0 1 1 0.0531 -0.4096 L 0.0381 -0.3251 A 0.027 0.027 0 0 1 -0.0153 -0.3326 z\" fill=\"#CBD5E1\"/><path d=\"M 0.0809 -0.3914 L 0.0738 -0.3739 A 0.05 0.05 0 0 1 -0.0092 -0.3589 L -0.022 -0.3727 A 0.062 0.062 0 1 1 0.0809 -0.3914 z\" fill=\"#CBD5E1\"/><path d=\"M 0.0815 -0.4488 C 0.0685 -0.5048 -0.0265 -0.5048 -0.0425 -0.4348 C -0.0485 -0.4048 -0.0405 -0.3798 -0.0225 -0.3628 C -0.0065 -0.3848 0.0035 -0.4048 0.0115 -0.4308 Q 0.0435 -0.4448 0.0815 -0.4488 z\" fill=\"#374151\"/><path d=\"M 0.0405 -0.3298 L -0.0395 -0.3498 Q -0.0895 -0.2798 -0.0495 -0.1998 L 0.0505 -0.2798 z\" fill=\"#374151\"/><path d=\"M 0.0522 -0.2686 L -0.0081 -0.1377 A 0.049 0.049 0 1 1 -0.0962 -0.1806 L -0.0305 -0.3088 A 0.046 0.046 0 0 1 0.0522 -0.2686 z\" fill=\"#8792A3\"/><path d=\"M 0.0486 -0.2822 L -0.0162 -0.1415 A 0.04 0.04 0 0 1 -0.0893 -0.174 L -0.0281 -0.3164 A 0.042 0.042 0 1 1 0.0486 -0.2822 z\" fill=\"#374151\"/><path d=\"M -0.0129 -0.153 L -0.0326 -0.0043 A 0.036 0.036 0 0 1 -0.1041 -0.0118 L -0.0925 -0.1613 A 0.04 0.04 0 1 1 -0.0129 -0.153 z\" fill=\"#374151\"/><path d=\"M -0.0493 -0.0089 L -0.0494 0.012 A 0.021 0.021 0 1 1 -0.091 0.0077 L -0.0869 -0.0128 A 0.019 0.019 0 0 1 -0.0493 -0.0089 z\" fill=\"#CBD5E1\"/></g> </g> <rect x=\"66\" y=\"500\" width=\"728\" height=\"52\" rx=\"0\" fill=\"#111827\" stroke=\"none\" stroke-width=\"3\" opacity=\"0.82\"/> <rect x=\"128\" y=\"508\" width=\"38\" height=\"36\" rx=\"4\" fill=\"#9CA3AF\" stroke=\"none\" stroke-width=\"3\"/> <text x=\"147\" y=\"538\" font-size=\"32\" font-weight=\"700\" fill=\"#111827\" text-anchor=\"middle\">A</text> <path d=\"M182 512h-8v28h8M212 512h8v28h-8\" fill=\"none\" stroke=\"#F9FAFB\" stroke-width=\"3\" stroke-linejoin=\"round\" stroke-linecap=\"round\" /> <circle cx=\"197\" cy=\"526\" r=\"6\" fill=\"none\" stroke=\"#F9FAFB\" stroke-width=\"3\"/> <circle cx=\"197\" cy=\"526\" r=\"12\" fill=\"none\" stroke=\"#F9FAFB\" stroke-width=\"2\"/> <text x=\"246\" y=\"538\" font-size=\"32\" font-weight=\"400\" fill=\"#F9FAFB\" text-anchor=\"start\">S.S.</text> <text x=\"306\" y=\"538\" font-size=\"34\" font-weight=\"500\" fill=\"#F9FAFB\" text-anchor=\"start\">1000</text> <text x=\"418\" y=\"538\" font-size=\"32\" font-weight=\"400\" fill=\"#F9FAFB\" text-anchor=\"start\">F</text> <text x=\"444\" y=\"538\" font-size=\"34\" font-weight=\"500\" fill=\"#F9FAFB\" text-anchor=\"start\">8.0</text> <text x=\"546\" y=\"538\" font-size=\"32\" font-weight=\"400\" fill=\"#F9FAFB\" text-anchor=\"start\">ISO</text> <text x=\"606\" y=\"538\" font-size=\"34\" font-weight=\"500\" fill=\"#F9FAFB\" text-anchor=\"start\">500</text> <rect x=\"706\" y=\"514\" width=\"46\" height=\"24\" rx=\"3\" fill=\"none\" stroke=\"#F9FAFB\" stroke-width=\"3\"/> <rect x=\"752\" y=\"521\" width=\"6\" height=\"10\" rx=\"0\" fill=\"#F9FAFB\" stroke=\"none\" stroke-width=\"3\"/> <rect x=\"711\" y=\"519\" width=\"7\" height=\"14\" rx=\"0\" fill=\"#F9FAFB\" stroke=\"none\" stroke-width=\"3\"/> <rect x=\"721\" y=\"519\" width=\"7\" height=\"14\" rx=\"0\" fill=\"#F9FAFB\" stroke=\"none\" stroke-width=\"3\"/> <rect x=\"731\" y=\"519\" width=\"7\" height=\"14\" rx=\"0\" fill=\"#F9FAFB\" stroke=\"none\" stroke-width=\"3\"/> <rect x=\"741\" y=\"519\" width=\"7\" height=\"14\" rx=\"0\" fill=\"#F9FAFB\" stroke=\"none\" stroke-width=\"3\"/> <rect x=\"128\" y=\"440\" width=\"56\" height=\"40\" rx=\"4\" fill=\"#F9FAFB\" stroke=\"none\" stroke-width=\"3\"/> <text x=\"156\" y=\"472\" font-size=\"32\" font-weight=\"700\" fill=\"#111827\" text-anchor=\"middle\">MF</text> <line x1=\"206\" y1=\"478\" x2=\"668\" y2=\"478\" stroke=\"#F9FAFB\" stroke-width=\"5\" stroke-linecap=\"butt\"/> <rect x=\"402.4\" y=\"467\" width=\"236.4\" height=\"22\" rx=\"0\" fill=\"#3B82F6\" stroke=\"none\" stroke-width=\"3\"/> <rect x=\"506.9\" y=\"463\" width=\"8\" height=\"30\" rx=\"0\" fill=\"#FFFFFF\" stroke=\"none\" stroke-width=\"3\"/> <text x=\"205.1\" y=\"452\" font-size=\"32\" font-weight=\"500\" fill=\"#F9FAFB\" text-anchor=\"middle\">0.1</text> <text x=\"262.4\" y=\"452\" font-size=\"32\" font-weight=\"500\" fill=\"#F9FAFB\" text-anchor=\"middle\">0.5</text> <text x=\"321.5\" y=\"452\" font-size=\"32\" font-weight=\"500\" fill=\"#F9FAFB\" text-anchor=\"middle\">1.0</text> <text x=\"386.2\" y=\"452\" font-size=\"32\" font-weight=\"500\" fill=\"#F9FAFB\" text-anchor=\"middle\">1.5</text> <text x=\"450.9\" y=\"452\" font-size=\"32\" font-weight=\"500\" fill=\"#F9FAFB\" text-anchor=\"middle\">2.0</text> <text x=\"510.9\" y=\"452\" font-size=\"32\" font-weight=\"500\" fill=\"#F9FAFB\" text-anchor=\"middle\">3.0</text> <text x=\"566.4\" y=\"452\" font-size=\"32\" font-weight=\"500\" fill=\"#F9FAFB\" text-anchor=\"middle\">5.0</text> <text x=\"614.9\" y=\"452\" font-size=\"32\" font-weight=\"500\" fill=\"#F9FAFB\" text-anchor=\"middle\">10</text> <text x=\"661.1\" y=\"452\" font-size=\"32\" font-weight=\"500\" fill=\"#F9FAFB\" text-anchor=\"middle\">∞</text> <text x=\"678\" y=\"488\" font-size=\"32\" font-weight=\"500\" fill=\"#F9FAFB\" text-anchor=\"start\">m</text> <rect x=\"74\" y=\"150\" width=\"50\" height=\"260\" rx=\"4\" fill=\"#111827\" stroke=\"none\" stroke-width=\"3\" opacity=\"0.55\"/> <line x1=\"84\" y1=\"168\" x2=\"102\" y2=\"168\" stroke=\"#F9FAFB\" stroke-width=\"3\" stroke-linecap=\"butt\"/> <line x1=\"84\" y1=\"186.7\" x2=\"95\" y2=\"186.7\" stroke=\"#F9FAFB\" stroke-width=\"3\" stroke-linecap=\"butt\"/> <line x1=\"84\" y1=\"205.4\" x2=\"102\" y2=\"205.4\" stroke=\"#F9FAFB\" stroke-width=\"3\" stroke-linecap=\"butt\"/> <line x1=\"84\" y1=\"224.1\" x2=\"95\" y2=\"224.1\" stroke=\"#F9FAFB\" stroke-width=\"3\" stroke-linecap=\"butt\"/> <line x1=\"84\" y1=\"242.8\" x2=\"102\" y2=\"242.8\" stroke=\"#F9FAFB\" stroke-width=\"3\" stroke-linecap=\"butt\"/> <line x1=\"84\" y1=\"261.5\" x2=\"95\" y2=\"261.5\" stroke=\"#F9FAFB\" stroke-width=\"3\" stroke-linecap=\"butt\"/> <line x1=\"84\" y1=\"280.2\" x2=\"102\" y2=\"280.2\" stroke=\"#F9FAFB\" stroke-width=\"3\" stroke-linecap=\"butt\"/> <line x1=\"84\" y1=\"298.9\" x2=\"95\" y2=\"298.9\" stroke=\"#F9FAFB\" stroke-width=\"3\" stroke-linecap=\"butt\"/> <line x1=\"84\" y1=\"317.6\" x2=\"102\" y2=\"317.6\" stroke=\"#F9FAFB\" stroke-width=\"3\" stroke-linecap=\"butt\"/> <line x1=\"84\" y1=\"336.3\" x2=\"95\" y2=\"336.3\" stroke=\"#F9FAFB\" stroke-width=\"3\" stroke-linecap=\"butt\"/> <line x1=\"84\" y1=\"355\" x2=\"102\" y2=\"355\" stroke=\"#F9FAFB\" stroke-width=\"3\" stroke-linecap=\"butt\"/> <line x1=\"84\" y1=\"373.7\" x2=\"95\" y2=\"373.7\" stroke=\"#F9FAFB\" stroke-width=\"3\" stroke-linecap=\"butt\"/> <line x1=\"84\" y1=\"392.4\" x2=\"102\" y2=\"392.4\" stroke=\"#F9FAFB\" stroke-width=\"3\" stroke-linecap=\"butt\"/> <text x=\"112\" y=\"180\" font-size=\"32\" font-weight=\"500\" fill=\"#F9FAFB\" text-anchor=\"middle\">+</text> <text x=\"112\" y=\"291\" font-size=\"32\" font-weight=\"500\" fill=\"#F9FAFB\" text-anchor=\"middle\">0</text> <text x=\"112\" y=\"400\" font-size=\"32\" font-weight=\"500\" fill=\"#F9FAFB\" text-anchor=\"middle\">−</text> <path d=\"M76 271L90 280L76 289z\" fill=\"#FBBF24\" stroke=\"none\" stroke-width=\"3\" stroke-linejoin=\"round\" stroke-linecap=\"round\" /> <rect x=\"402\" y=\"262\" width=\"56\" height=\"56\" rx=\"0\" fill=\"none\" stroke=\"#FFFFFF\" stroke-width=\"4\"/> <rect x=\"590\" y=\"344\" width=\"150\" height=\"74\" rx=\"6\" fill=\"#374151\" stroke=\"none\" stroke-width=\"3\"/> <path d=\"M590 418L590 418C594.2 418 594.2 416.7 598.3 416.7C602.5 416.7 602.5 412.8 606.7 412.8C610.8 412.8 610.8 407.6 615 407.6C619.2 407.6 619.2 398.5 623.3 398.5C627.5 398.5 627.5 385.4 631.7 385.4C635.8 385.4 635.8 371.1 640 371.1C644.2 371.1 644.2 359.4 648.3 359.4C652.5 359.4 652.5 352.9 656.7 352.9C660.8 352.9 660.8 357.4 665 357.4C669.2 357.4 669.2 367.2 673.3 367.2C677.5 367.2 677.5 377.6 681.7 377.6C685.8 377.6 685.8 385.4 690 385.4C694.2 385.4 694.2 393.3 698.3 393.3C702.5 393.3 702.5 402.4 706.7 402.4C710.8 402.4 710.8 410.2 715 410.2C719.2 410.2 719.2 414.7 723.3 414.7C727.5 414.7 727.5 417.3 731.7 417.3C735.8 417.3 735.8 418 740 418L740 418z\" fill=\"#FFFFFF\" stroke=\"none\" stroke-width=\"3\" stroke-linejoin=\"round\" stroke-linecap=\"round\" /> <text x=\"640\" y=\"112\" font-size=\"34\" font-weight=\"500\" fill=\"#F9FAFB\" text-anchor=\"middle\">1234</text> <rect x=\"690\" y=\"84\" width=\"36\" height=\"34\" rx=\"6\" fill=\"#F9FAFB\" stroke=\"none\" stroke-width=\"3\"/> <text x=\"708\" y=\"112\" font-size=\"32\" font-weight=\"700\" fill=\"#111827\" text-anchor=\"middle\">L</text> <text x=\"758\" y=\"168\" font-size=\"32\" font-weight=\"700\" fill=\"#F9FAFB\" text-anchor=\"middle\">WB</text> <path d=\"M738 196h26v-5h8v5h6v34h-40zM778 204h8v20h-8\" fill=\"#F9FAFB\" stroke=\"none\" stroke-width=\"3\" stroke-linejoin=\"round\" stroke-linecap=\"round\" /> <text x=\"758\" y=\"272\" font-size=\"32\" font-weight=\"700\" fill=\"#F9FAFB\" text-anchor=\"middle\">DR</text> <text x=\"758\" y=\"302\" font-size=\"32\" font-weight=\"700\" fill=\"#F9FAFB\" text-anchor=\"middle\">400</text> <line x1=\"28\" y1=\"280\" x2=\"76\" y2=\"280\" stroke=\"#FFFFFF\" stroke-width=\"7\" stroke-linecap=\"round\"/> <line x1=\"28\" y1=\"280\" x2=\"76\" y2=\"280\" stroke=\"#1F2937\" stroke-width=\"3\" stroke-linecap=\"round\"/> <circle cx=\"76\" cy=\"280\" r=\"6\" fill=\"#1F2937\" stroke=\"#FFFFFF\" stroke-width=\"2\"/> <circle cx=\"28\" cy=\"280\" r=\"29\" fill=\"#FFFFFF\" stroke=\"none\" stroke-width=\"3\"/> <circle cx=\"28\" cy=\"280\" r=\"26\" fill=\"#BE123C\" stroke=\"none\" stroke-width=\"3\"/> <text x=\"28\" y=\"292.6\" font-size=\"35.1\" font-weight=\"700\" fill=\"#FFFFFF\" text-anchor=\"middle\">E</text> <line x1=\"28\" y1=\"460\" x2=\"126\" y2=\"460\" stroke=\"#FFFFFF\" stroke-width=\"7\" stroke-linecap=\"round\"/> <line x1=\"28\" y1=\"460\" x2=\"126\" y2=\"460\" stroke=\"#1F2937\" stroke-width=\"3\" stroke-linecap=\"round\"/> <circle cx=\"126\" cy=\"460\" r=\"6\" fill=\"#1F2937\" stroke=\"#FFFFFF\" stroke-width=\"2\"/> <circle cx=\"28\" cy=\"460\" r=\"29\" fill=\"#FFFFFF\" stroke=\"none\" stroke-width=\"3\"/> <circle cx=\"28\" cy=\"460\" r=\"26\" fill=\"#047857\" stroke=\"none\" stroke-width=\"3\"/> <text x=\"28\" y=\"472.6\" font-size=\"35.1\" font-weight=\"700\" fill=\"#FFFFFF\" text-anchor=\"middle\">F</text> <line x1=\"832\" y1=\"212\" x2=\"788\" y2=\"212\" stroke=\"#FFFFFF\" stroke-width=\"7\" stroke-linecap=\"round\"/> <line x1=\"832\" y1=\"212\" x2=\"788\" y2=\"212\" stroke=\"#1F2937\" stroke-width=\"3\" stroke-linecap=\"round\"/> <circle cx=\"788\" cy=\"212\" r=\"6\" fill=\"#1F2937\" stroke=\"#FFFFFF\" stroke-width=\"2\"/> <circle cx=\"832\" cy=\"212\" r=\"29\" fill=\"#FFFFFF\" stroke=\"none\" stroke-width=\"3\"/> <circle cx=\"832\" cy=\"212\" r=\"26\" fill=\"#7E22CE\" stroke=\"none\" stroke-width=\"3\"/> <text x=\"832\" y=\"224.6\" font-size=\"35.1\" font-weight=\"700\" fill=\"#FFFFFF\" text-anchor=\"middle\">L</text> <line x1=\"832\" y1=\"152\" x2=\"788\" y2=\"158\" stroke=\"#FFFFFF\" stroke-width=\"7\" stroke-linecap=\"round\"/> <line x1=\"832\" y1=\"152\" x2=\"788\" y2=\"158\" stroke=\"#1F2937\" stroke-width=\"3\" stroke-linecap=\"round\"/> <circle cx=\"788\" cy=\"158\" r=\"6\" fill=\"#1F2937\" stroke=\"#FFFFFF\" stroke-width=\"2\"/> <circle cx=\"832\" cy=\"152\" r=\"29\" fill=\"#FFFFFF\" stroke=\"none\" stroke-width=\"3\"/> <circle cx=\"832\" cy=\"152\" r=\"26\" fill=\"#374151\" stroke=\"none\" stroke-width=\"3\"/> <text x=\"832\" y=\"164.6\" font-size=\"35.1\" font-weight=\"700\" fill=\"#FFFFFF\" text-anchor=\"middle\">8</text> <line x1=\"832\" y1=\"284\" x2=\"788\" y2=\"284\" stroke=\"#FFFFFF\" stroke-width=\"7\" stroke-linecap=\"round\"/> <line x1=\"832\" y1=\"284\" x2=\"788\" y2=\"284\" stroke=\"#1F2937\" stroke-width=\"3\" stroke-linecap=\"round\"/> <circle cx=\"788\" cy=\"284\" r=\"6\" fill=\"#1F2937\" stroke=\"#FFFFFF\" stroke-width=\"2\"/> <circle cx=\"832\" cy=\"284\" r=\"29\" fill=\"#FFFFFF\" stroke=\"none\" stroke-width=\"3\"/> <circle cx=\"832\" cy=\"284\" r=\"26\" fill=\"#374151\" stroke=\"none\" stroke-width=\"3\"/> <text x=\"832\" y=\"296.6\" font-size=\"35.1\" font-weight=\"700\" fill=\"#FFFFFF\" text-anchor=\"middle\">9</text> <line x1=\"832\" y1=\"380\" x2=\"742\" y2=\"380\" stroke=\"#FFFFFF\" stroke-width=\"7\" stroke-linecap=\"round\"/> <line x1=\"832\" y1=\"380\" x2=\"742\" y2=\"380\" stroke=\"#1F2937\" stroke-width=\"3\" stroke-linecap=\"round\"/> <circle cx=\"742\" cy=\"380\" r=\"6\" fill=\"#1F2937\" stroke=\"#FFFFFF\" stroke-width=\"2\"/> <circle cx=\"832\" cy=\"380\" r=\"29\" fill=\"#FFFFFF\" stroke=\"none\" stroke-width=\"3\"/> <circle cx=\"832\" cy=\"380\" r=\"26\" fill=\"#374151\" stroke=\"none\" stroke-width=\"3\"/> <text x=\"832\" y=\"392.6\" font-size=\"35.1\" font-weight=\"700\" fill=\"#FFFFFF\" text-anchor=\"middle\">5</text> <line x1=\"430\" y1=\"30\" x2=\"430\" y2=\"260\" stroke=\"#FFFFFF\" stroke-width=\"7\" stroke-linecap=\"round\"/> <line x1=\"430\" y1=\"30\" x2=\"430\" y2=\"260\" stroke=\"#1F2937\" stroke-width=\"3\" stroke-linecap=\"round\"/> <circle cx=\"430\" cy=\"260\" r=\"6\" fill=\"#1F2937\" stroke=\"#FFFFFF\" stroke-width=\"2\"/> <circle cx=\"430\" cy=\"30\" r=\"29\" fill=\"#FFFFFF\" stroke=\"none\" stroke-width=\"3\"/> <circle cx=\"430\" cy=\"30\" r=\"26\" fill=\"#374151\" stroke=\"none\" stroke-width=\"3\"/> <text x=\"430\" y=\"42.6\" font-size=\"35.1\" font-weight=\"700\" fill=\"#FFFFFF\" text-anchor=\"middle\">1</text> <line x1=\"640\" y1=\"30\" x2=\"640\" y2=\"82\" stroke=\"#FFFFFF\" stroke-width=\"7\" stroke-linecap=\"round\"/> <line x1=\"640\" y1=\"30\" x2=\"640\" y2=\"82\" stroke=\"#1F2937\" stroke-width=\"3\" stroke-linecap=\"round\"/> <circle cx=\"640\" cy=\"82\" r=\"6\" fill=\"#1F2937\" stroke=\"#FFFFFF\" stroke-width=\"2\"/> <circle cx=\"640\" cy=\"30\" r=\"29\" fill=\"#FFFFFF\" stroke=\"none\" stroke-width=\"3\"/> <circle cx=\"640\" cy=\"30\" r=\"26\" fill=\"#374151\" stroke=\"none\" stroke-width=\"3\"/> <text x=\"640\" y=\"42.6\" font-size=\"35.1\" font-weight=\"700\" fill=\"#FFFFFF\" text-anchor=\"middle\">7</text> <line x1=\"147\" y1=\"592\" x2=\"147\" y2=\"546\" stroke=\"#FFFFFF\" stroke-width=\"7\" stroke-linecap=\"round\"/> <line x1=\"147\" y1=\"592\" x2=\"147\" y2=\"546\" stroke=\"#1F2937\" stroke-width=\"3\" stroke-linecap=\"round\"/> <circle cx=\"147\" cy=\"546\" r=\"6\" fill=\"#1F2937\" stroke=\"#FFFFFF\" stroke-width=\"2\"/> <circle cx=\"147\" cy=\"592\" r=\"29\" fill=\"#FFFFFF\" stroke=\"none\" stroke-width=\"3\"/> <circle cx=\"147\" cy=\"592\" r=\"26\" fill=\"#374151\" stroke=\"none\" stroke-width=\"3\"/> <text x=\"147\" y=\"604.6\" font-size=\"35.1\" font-weight=\"700\" fill=\"#FFFFFF\" text-anchor=\"middle\">3</text> <line x1=\"222\" y1=\"592\" x2=\"204\" y2=\"546\" stroke=\"#FFFFFF\" stroke-width=\"7\" stroke-linecap=\"round\"/> <line x1=\"222\" y1=\"592\" x2=\"204\" y2=\"546\" stroke=\"#1F2937\" stroke-width=\"3\" stroke-linecap=\"round\"/> <circle cx=\"204\" cy=\"546\" r=\"6\" fill=\"#1F2937\" stroke=\"#FFFFFF\" stroke-width=\"2\"/> <circle cx=\"222\" cy=\"592\" r=\"29\" fill=\"#FFFFFF\" stroke=\"none\" stroke-width=\"3\"/> <circle cx=\"222\" cy=\"592\" r=\"26\" fill=\"#374151\" stroke=\"none\" stroke-width=\"3\"/> <text x=\"222\" y=\"604.6\" font-size=\"35.1\" font-weight=\"700\" fill=\"#FFFFFF\" text-anchor=\"middle\">4</text> <line x1=\"336\" y1=\"592\" x2=\"336\" y2=\"546\" stroke=\"#FFFFFF\" stroke-width=\"7\" stroke-linecap=\"round\"/> <line x1=\"336\" y1=\"592\" x2=\"336\" y2=\"546\" stroke=\"#1F2937\" stroke-width=\"3\" stroke-linecap=\"round\"/> <circle cx=\"336\" cy=\"546\" r=\"6\" fill=\"#1F2937\" stroke=\"#FFFFFF\" stroke-width=\"2\"/> <circle cx=\"336\" cy=\"592\" r=\"29\" fill=\"#FFFFFF\" stroke=\"none\" stroke-width=\"3\"/> <circle cx=\"336\" cy=\"592\" r=\"26\" fill=\"#374151\" stroke=\"none\" stroke-width=\"3\"/> <text x=\"336\" y=\"604.6\" font-size=\"35.1\" font-weight=\"700\" fill=\"#FFFFFF\" text-anchor=\"middle\">2</text> <line x1=\"452\" y1=\"592\" x2=\"452\" y2=\"546\" stroke=\"#FFFFFF\" stroke-width=\"7\" stroke-linecap=\"round\"/> <line x1=\"452\" y1=\"592\" x2=\"452\" y2=\"546\" stroke=\"#1F2937\" stroke-width=\"3\" stroke-linecap=\"round\"/> <circle cx=\"452\" cy=\"546\" r=\"6\" fill=\"#1F2937\" stroke=\"#FFFFFF\" stroke-width=\"2\"/> <circle cx=\"452\" cy=\"592\" r=\"29\" fill=\"#FFFFFF\" stroke=\"none\" stroke-width=\"3\"/> <circle cx=\"452\" cy=\"592\" r=\"26\" fill=\"#B45309\" stroke=\"none\" stroke-width=\"3\"/> <text x=\"452\" y=\"604.6\" font-size=\"35.1\" font-weight=\"700\" fill=\"#FFFFFF\" text-anchor=\"middle\">A</text> <line x1=\"600\" y1=\"592\" x2=\"600\" y2=\"546\" stroke=\"#FFFFFF\" stroke-width=\"7\" stroke-linecap=\"round\"/> <line x1=\"600\" y1=\"592\" x2=\"600\" y2=\"546\" stroke=\"#1F2937\" stroke-width=\"3\" stroke-linecap=\"round\"/> <circle cx=\"600\" cy=\"546\" r=\"6\" fill=\"#1F2937\" stroke=\"#FFFFFF\" stroke-width=\"2\"/> <circle cx=\"600\" cy=\"592\" r=\"29\" fill=\"#FFFFFF\" stroke=\"none\" stroke-width=\"3\"/> <circle cx=\"600\" cy=\"592\" r=\"26\" fill=\"#1D4ED8\" stroke=\"none\" stroke-width=\"3\"/> <text x=\"600\" y=\"604.6\" font-size=\"35.1\" font-weight=\"700\" fill=\"#FFFFFF\" text-anchor=\"middle\">I</text> <line x1=\"730\" y1=\"592\" x2=\"730\" y2=\"542\" stroke=\"#FFFFFF\" stroke-width=\"7\" stroke-linecap=\"round\"/> <line x1=\"730\" y1=\"592\" x2=\"730\" y2=\"542\" stroke=\"#1F2937\" stroke-width=\"3\" stroke-linecap=\"round\"/> <circle cx=\"730\" cy=\"542\" r=\"6\" fill=\"#1F2937\" stroke=\"#FFFFFF\" stroke-width=\"2\"/> <circle cx=\"730\" cy=\"592\" r=\"29\" fill=\"#FFFFFF\" stroke=\"none\" stroke-width=\"3\"/> <circle cx=\"730\" cy=\"592\" r=\"26\" fill=\"#374151\" stroke=\"none\" stroke-width=\"3\"/> <text x=\"730\" y=\"604.6\" font-size=\"35.1\" font-weight=\"700\" fill=\"#FFFFFF\" text-anchor=\"middle\">6</text> <circle cx=\"28\" cy=\"660\" r=\"21\" fill=\"#B45309\" stroke=\"none\" stroke-width=\"3\"/> <text x=\"28\" y=\"671.5\" font-size=\"32.0\" font-weight=\"700\" fill=\"#FFFFFF\" text-anchor=\"middle\">A</text> <text x=\"64\" y=\"672\" font-size=\"32\" font-weight=\"500\" fill=\"#111827\" text-anchor=\"start\">Aperture: f/8</text> <circle cx=\"28\" cy=\"707\" r=\"21\" fill=\"#7E22CE\" stroke=\"none\" stroke-width=\"3\"/> <text x=\"28\" y=\"718.5\" font-size=\"32.0\" font-weight=\"700\" fill=\"#FFFFFF\" text-anchor=\"middle\">L</text> <text x=\"64\" y=\"719\" font-size=\"32\" font-weight=\"500\" fill=\"#111827\" text-anchor=\"start\">Film of your look</text> <circle cx=\"28\" cy=\"754\" r=\"21\" fill=\"#1D4ED8\" stroke=\"none\" stroke-width=\"3\"/> <text x=\"28\" y=\"765.5\" font-size=\"32.0\" font-weight=\"700\" fill=\"#FFFFFF\" text-anchor=\"middle\">I</text> <text x=\"64\" y=\"766\" font-size=\"32\" font-weight=\"500\" fill=\"#111827\" text-anchor=\"start\">ISO the camera chose</text> <circle cx=\"28\" cy=\"801\" r=\"21\" fill=\"#047857\" stroke=\"none\" stroke-width=\"3\"/> <text x=\"28\" y=\"812.5\" font-size=\"32.0\" font-weight=\"700\" fill=\"#FFFFFF\" text-anchor=\"middle\">F</text> <text x=\"64\" y=\"813\" font-size=\"32\" font-weight=\"500\" fill=\"#111827\" text-anchor=\"start\">MF, white line at 3 m,</text> <text x=\"64\" y=\"851\" font-size=\"32\" font-weight=\"500\" fill=\"#111827\" text-anchor=\"start\">blue bar is sharp</text> <circle cx=\"28\" cy=\"886\" r=\"21\" fill=\"#BE123C\" stroke=\"none\" stroke-width=\"3\"/> <text x=\"28\" y=\"897.5\" font-size=\"32.0\" font-weight=\"700\" fill=\"#FFFFFF\" text-anchor=\"middle\">E</text> <text x=\"64\" y=\"898\" font-size=\"32\" font-weight=\"500\" fill=\"#111827\" text-anchor=\"start\">Exposure: pointer at 0</text> <circle cx=\"28\" cy=\"933\" r=\"21\" fill=\"#374151\" stroke=\"none\" stroke-width=\"3\"/> <text x=\"28\" y=\"944.5\" font-size=\"32.0\" font-weight=\"700\" fill=\"#FFFFFF\" text-anchor=\"middle\">1</text> <text x=\"64\" y=\"945\" font-size=\"32\" font-weight=\"500\" fill=\"#111827\" text-anchor=\"start\">Focus frame</text> <circle cx=\"438\" cy=\"660\" r=\"21\" fill=\"#374151\" stroke=\"none\" stroke-width=\"3\"/> <text x=\"438\" y=\"671.5\" font-size=\"32.0\" font-weight=\"700\" fill=\"#FFFFFF\" text-anchor=\"middle\">2</text> <text x=\"474\" y=\"672\" font-size=\"32\" font-weight=\"500\" fill=\"#111827\" text-anchor=\"start\">Shutter: 1/1000 second</text> <circle cx=\"438\" cy=\"707\" r=\"21\" fill=\"#374151\" stroke=\"none\" stroke-width=\"3\"/> <text x=\"438\" y=\"718.5\" font-size=\"32.0\" font-weight=\"700\" fill=\"#FFFFFF\" text-anchor=\"middle\">3</text> <text x=\"474\" y=\"719\" font-size=\"32\" font-weight=\"500\" fill=\"#111827\" text-anchor=\"start\">Mode A: you set aperture</text> <circle cx=\"438\" cy=\"754\" r=\"21\" fill=\"#374151\" stroke=\"none\" stroke-width=\"3\"/> <text x=\"438\" y=\"765.5\" font-size=\"32.0\" font-weight=\"700\" fill=\"#FFFFFF\" text-anchor=\"middle\">4</text> <text x=\"474\" y=\"766\" font-size=\"32\" font-weight=\"500\" fill=\"#111827\" text-anchor=\"start\">How light is measured</text> <circle cx=\"438\" cy=\"801\" r=\"21\" fill=\"#374151\" stroke=\"none\" stroke-width=\"3\"/> <text x=\"438\" y=\"812.5\" font-size=\"32.0\" font-weight=\"700\" fill=\"#FFFFFF\" text-anchor=\"middle\">5</text> <text x=\"474\" y=\"813\" font-size=\"32\" font-weight=\"500\" fill=\"#111827\" text-anchor=\"start\">Histogram: dark to bright</text> <circle cx=\"438\" cy=\"848\" r=\"21\" fill=\"#374151\" stroke=\"none\" stroke-width=\"3\"/> <text x=\"438\" y=\"859.5\" font-size=\"32.0\" font-weight=\"700\" fill=\"#FFFFFF\" text-anchor=\"middle\">6</text> <text x=\"474\" y=\"860\" font-size=\"32\" font-weight=\"500\" fill=\"#111827\" text-anchor=\"start\">Battery</text> <circle cx=\"438\" cy=\"895\" r=\"21\" fill=\"#374151\" stroke=\"none\" stroke-width=\"3\"/> <text x=\"438\" y=\"906.5\" font-size=\"32.0\" font-weight=\"700\" fill=\"#FFFFFF\" text-anchor=\"middle\">7</text> <text x=\"474\" y=\"907\" font-size=\"32\" font-weight=\"500\" fill=\"#111827\" text-anchor=\"start\">Photos left, size L</text> <circle cx=\"438\" cy=\"942\" r=\"21\" fill=\"#374151\" stroke=\"none\" stroke-width=\"3\"/> <text x=\"438\" y=\"953.5\" font-size=\"32.0\" font-weight=\"700\" fill=\"#FFFFFF\" text-anchor=\"middle\">8</text> <text x=\"474\" y=\"954\" font-size=\"32\" font-weight=\"500\" fill=\"#111827\" text-anchor=\"start\">White balance</text> <circle cx=\"438\" cy=\"989\" r=\"21\" fill=\"#374151\" stroke=\"none\" stroke-width=\"3\"/> <text x=\"438\" y=\"1000.5\" font-size=\"32.0\" font-weight=\"700\" fill=\"#FFFFFF\" text-anchor=\"middle\">9</text> <text x=\"474\" y=\"1001\" font-size=\"32\" font-weight=\"500\" fill=\"#111827\" text-anchor=\"start\">Dynamic range</text> ";
  /* GEN:END */

  var P = 'w-cameraScreen-';
  var KEY = 'pocket-tour-screen';
  var VB = [0, 0, 860, 626];

  // Shooting screen: box in drawing units, the badge it carries in the drawing, one line, details.
  var SHOOT = [
    { k: 's-A', b: 'A', life: 'A', name: 'Aperture', box: [405, 512, 500, 546], one: 'Your aperture: f/8.',
      more: 'Set with the aperture ring: f/8 by day, f/2 in the dark. Focused at 3 m, f/8 is sharp from about 1.6 m to 18 m or more.' },
    { k: 's-L', b: 'L', life: 'L', name: 'Film simulation', box: [686, 80, 730, 122], one: 'The film of your look.',
      more: 'C1 uses REALA ACE. Each look brings its own film; Fn1 changes the look. Quick Menu tile 2 tries another film.' },
    { k: 's-I', b: 'I', life: 'I', name: 'Sensitivity (ISO)', box: [540, 512, 640, 546], one: 'The ISO the camera chose.',
      more: 'In AUTO1 the camera keeps ISO low and the shutter fast. As light falls the shutter slows to 1/250, then ISO rises to 12800. C1 never goes below ISO 500, because DR400 needs it.' },
    { k: 's-F', b: 'F', life: 'F', name: 'Focus mode and distance', box: [128, 440, 668, 492], one: 'MF: the white line is where you focused, the blue bar is sharp.',
      more: 'Focus switch on M, focused at 3 m with AEL/AFL (test it once). No scale? Press DISP/BACK until it returns.' },
    { k: 's-E', b: 'E', life: 'E', name: 'Exposure indicator', box: [74, 150, 124, 410], one: 'The pointer shows the exposure dial: at 0.',
      more: 'Plus is brighter, minus darker, in thirds of a stop. Each look has its own start.' },
    { k: 's-1', b: '1', name: 'Focus frame', box: [402, 262, 458, 318], one: 'Where the camera focuses.',
      more: 'Move it with the focus stick. Tilt the stick, then turn the rear dial, to change its size. On M, AEL/AFL focuses here.' },
    { k: 's-2', b: '2', name: 'Shutter speed', box: [236, 512, 372, 546], one: 'Shutter speed: 1/1000 second.',
      more: 'The camera chose it. Your ISO mode sets the slowest it aims for: AUTO1 1/250, AUTO2 1/125, AUTO3 1/500.' },
    { k: 's-3', b: '3', name: 'Shooting mode', box: [126, 506, 168, 546], one: 'Mode A: you set the aperture.',
      more: 'With the shutter speed dial on A and the aperture ring on a number, the camera picks the shutter speed.' },
    { k: 's-4', b: '4', name: 'Metering', box: [182, 511, 212, 541], one: 'How light is measured.',
      more: 'PHOTOMETRY MULTI (my choice). SPOT for a lit face in the dark: Quick Menu tile 12. SPOT reads where you focus (INTERLOCK SPOT AE & FOCUS AREA ON).' },
    { k: 's-5', b: '5', name: 'Histogram', box: [590, 344, 740, 418], one: 'Dark on the left, bright on the right.',
      more: 'Piled against the right, or blinking parts in the photo: too bright, no detail there; turn E towards minus. Piled on the left: too dark; turn E towards plus.' },
    { k: 's-6', b: '6', name: 'Battery level', box: [704, 512, 760, 540], one: 'How much charge is left.',
      more: 'Bars from full down to red. Red: charge as soon as possible. Blinking red: turn off and recharge. About 320 shots a charge with the screen, 450 with the optical finder.' },
    { k: 's-7', b: '7', name: 'Frames left', box: [598, 88, 682, 120], one: 'Photos left on the card, at size L.',
      more: 'It shows 9999 when there is room for more. With FINE+RAW each photo is two files.' },
    { k: 's-8', b: '8', name: 'White balance', box: [734, 146, 784, 180], one: 'The white balance of your look.',
      more: 'C1: AUTO. Lamps give an odd colour? Quick Menu tile 4.' },
    { k: 's-9', b: '9', name: 'Dynamic range', box: [734, 250, 784, 306], one: 'Dynamic range: 400.',
      more: 'DR400 keeps more detail in a bright sky; it needs ISO 500 or more. The sky burns out on a DR200 look? Quick Menu tile 3.' }
  ];
  // Other indicators named in the manual that you may meet on the trip.
  var SOMETIMES = [
    { k: 'o-nd', name: 'ND filter indicator', one: 'The ND filter is on.', more: 'Turn and hold the viewfinder selector to switch it off (recommended setup: test it once). Use it for f/2 in strong sun.' },
    { k: 'o-sound', name: 'Sound and flash indicator', one: 'Shows the SOUND & FLASH setting.', more: 'OFF for quiet places; the flash needs it ON. SET UP > USER SETTING, or Quick Menu tile 15.' },
    { k: 'o-bt', name: 'Bluetooth ON/OFF', one: 'Bluetooth, for the phone link.', more: 'It must be on for the phone to send its location. AIRPLANE MODE switches it off.' },
    { k: 'o-loc', name: 'Location data download status', one: 'The phone is sending its location.', more: 'Only while the XApp is running on the phone. Then GEOTAGGING writes it into each photo.' },
    { k: 'o-cont', name: 'Continuous mode', one: 'A burst is set.', more: 'Press DRIVE/DELETE and pick STILL IMAGE for one photo per press.' },
    { k: 'o-timer', name: 'Self-timer indicator', one: 'The self-timer is on.', more: 'Each press waits 2 or 10 seconds. Quick Menu tile 13: OFF.' },
    { k: 'o-shutter', name: 'Shutter type', one: 'Which shutter is set.', more: 'ELECTRONIC is silent but can bend fast movement. Yours: MECHANICAL + ELECTRONIC.' },
    { k: 'o-lock', name: 'Control lock', one: 'The controls are locked.', more: 'Press and hold MENU/OK to unlock them.' },
    { k: 'o-ael', name: 'AE lock and AF lock', one: 'Brightness or focus is held.', more: 'Shown when a lock is on. With AEL/AFL set to AF-ON, it focuses instead.' },
    { k: 'o-tele', name: 'Digital teleconverter', one: 'DIGITAL TELE-CONV. is on.', more: 'Framing like 35, 50 or 70 mm. The JPEG is cropped, the RAW is not. Yours: off.' }
  ];
  // Playback screen: position in per cent of the photo (left, top), label drawn on the screen.
  var PLAY = [
    { k: 'p-frame', name: 'Frame number', at: [3, 3], label: '100-0001', one: 'The photo\u2019s number on the card.', more: 'Each photo gets the next number.' },
    { k: 'p-date', name: 'Date and time', at: [3, 13], label: '21.12.2026 10:24', one: 'When you took it.', more: 'From the camera\u2019s clock (SET UP > USER SETTING > DATE/TIME).' },
    { k: 'p-loc', name: 'Location data', at: [62, 3], label: 'LOC', one: 'The photo has a location.', more: 'It comes from the phone while the XApp runs, with GEOTAGGING ON. No mark: no location in this photo.' },
    { k: 'p-bt', name: 'Bluetooth ON/OFF', at: [74, 3], label: 'BT', one: 'Bluetooth is on.', more: 'Needed for the phone link and the location.' },
    { k: 'p-protect', name: 'Protected image', at: [84, 3], label: 'KEY', one: 'Protected against deletion.', more: 'Protected photos cannot be sent with the camera\u2019s own TRANSFER IMAGE TO SMARTPHONE.' },
    { k: 'p-face', name: 'Face detection indicator', at: [84, 13], label: 'FACE', one: 'Shows face detection for this photo.', more: 'One of the playback indicators in the manual. Face detection is what Fn2 switches on and off.' },
    { k: 'p-exp', name: 'Shutter speed, aperture, ISO, exposure', at: [3, 72], label: '1/1000  F8  ISO 500  \u00b10', one: 'How this photo was taken.', more: 'Shutter speed, aperture, ISO and exposure compensation, read from the photo.' },
    { k: 'p-film', name: 'Film simulation', at: [3, 84], label: 'REALA ACE', one: 'The film of the look you used.', more: 'C1 is REALA ACE. A RAW copy lets you change the look later in the camera.' },
    { k: 'p-dr', name: 'Dynamic range', at: [37, 84], label: 'DR400', one: 'Dynamic range of this photo.', more: 'From the look: C1 uses DR400.' },
    { k: 'p-wb', name: 'White balance', at: [54, 84], label: 'AUTO', one: 'White balance of this photo.', more: 'From the look: C1 uses AUTO.' },
    { k: 'p-size', name: 'Image size and quality', at: [70, 84], label: 'L FINE+RAW', one: 'Size L, FINE+RAW.', more: 'All 40 megapixels, one JPEG to share and one RAW to rescue.' },
    { k: 'p-bat', name: 'Low battery', at: [70, 72], label: 'LOW BAT', one: 'Shows when the battery is low.', more: 'Charge with the camera off, about 5 hours.' }
  ];
  var DISP = ['Standard', 'Information off', 'Info display'];
  var INFO = ['Basic data', 'Info display 1', 'Info display 2', 'Info display 3'];
  var ALL = SHOOT.concat(SOMETIMES, PLAY);
  var BY = {}; ALL.forEach(function (it) { BY[it.k] = it; });

  function loadSeen() { try { return JSON.parse(localStorage.getItem(KEY) || '[]'); } catch (e) { return []; } }
  function saveSeen(a) { try { localStorage.setItem(KEY, JSON.stringify(a)); } catch (e) { /* private mode */ } }
  function pad(n) { return (n < 10 ? '0' : '') + n; }

  function mount(root, opts) {
    opts = opts || {};
    var scr = opts.screen === 'play' ? 'play' : 'shoot';
    var seen = loadSeen().filter(function (k) { return BY[k]; });
    var sel = null, more = false, done = false;
    var disp = 0, info = 0, zoom = false;
    var listeners = [];
    function on(t, ev, fn) { t.addEventListener(ev, fn); listeners.push([t, ev, fn]); }

    root.classList.add(P + 'root');
    root.innerHTML =
      '<div class="' + P + 'bar"><div class="' + P + 'readout"><span class="' + P + 'lbl">Explored</span><b class="' + P + 'count"></b></div></div>' +
      '<div class="' + P + 'tabs" role="tablist" aria-label="Which screen"><button type="button" role="tab" data-scr="shoot">Shooting</button><button type="button" role="tab" data-scr="play">Playback</button></div>' +
      '<div class="' + P + 'stage"></div>' +
      '<div class="' + P + 'card" aria-live="polite"></div>' +
      '<p class="' + P + 'or">Or pick by name</p>' +
      '<div class="' + P + 'chips" role="group" aria-label="Items on this screen"></div>' +
      '<div class="' + P + 'extra"></div>';
    var stage = root.querySelector('.' + P + 'stage'), pick = null;
    if (document.documentElement.getAttribute('data-look') === 'v2') { // one row of tabs a screen
      root.querySelector('.' + P + 'tabs').outerHTML = '<label class="pickword"><span></span><select aria-label="Which screen"><option value="shoot">Shooting</option><option value="play">Playback</option></select></label>';
      pick = root.querySelector('.pickword select');
      on(pick, 'change', function () { scr = pick.value; sel = null; draw(); renderCard(false); });
    }
    var card = root.querySelector('.' + P + 'card');
    var chips = root.querySelector('.' + P + 'chips');
    var extra = root.querySelector('.' + P + 'extra');
    var countEl = root.querySelector('.' + P + 'count');

    function count() {
      countEl.textContent = pad(seen.length) + '/' + ALL.length;
      if (typeof opts.onProgress === 'function') opts.onProgress(seen.length, ALL.length);
    }
    function chip(it) {
      return '<button type="button" data-k="' + it.k + '"' + (seen.indexOf(it.k) >= 0 ? ' class="' + P + 'seen"' : '') + '>' +
        (it.b ? '<span class="' + P + 'b' + (it.life ? ' ' + P + 'b-' + it.life : '') + '">' + it.b + '</span>' : '') + '<span>' + esc(it.name) + '</span></button>';
    }

    function draw() {
      if (pick) { pick.value = scr; pick.previousSibling.textContent = pick.options[pick.selectedIndex].text; }
      root.querySelectorAll('[data-scr]').forEach(function (b) { b.setAttribute('aria-selected', String(b.dataset.scr === scr)); });
      if (scr === 'shoot') {
        stage.className = P + 'stage';
        stage.innerHTML = '<svg class="' + P + 'svg" viewBox="' + VB.join(' ') + '" role="img" aria-label="The shooting screen in your daytime setup" font-family="-apple-system, \'Helvetica Neue\', Arial, sans-serif">' +
          SHOOT_ART + '<g class="' + P + 'marks">' + SHOOT.map(function (it) {
            var b = it.box; return '<rect class="' + P + 'mark" data-for="' + it.k + '" x="' + (b[0] - 6) + '" y="' + (b[1] - 6) + '" width="' + (b[2] - b[0] + 12) + '" height="' + (b[3] - b[1] + 12) + '" rx="8"/>';
          }).join('') + '</g></svg>';
        chips.innerHTML = SHOOT.map(chip).join('');
        extra.innerHTML = '<h4 aria-level="3" class="' + P + 'h">Sometimes you see</h4><div class="' + P + 'chips">' + SOMETIMES.map(chip).join('') + '</div>';
      } else {
        stage.className = P + 'stage ' + P + 'pb';
        stage.innerHTML = '<div class="' + P + 'pbscr" aria-label="The playback screen">' +
          '<img class="' + P + 'photo' + (zoom ? ' ' + P + 'zoom' : '') + '" alt="A photo in playback" src="' + new URL('../../camera/img/look-c1.jpg', BASE).href + '">' +
          (disp === 1 ? '' : PLAY.map(function (it) {
            return '<button type="button" class="' + P + 'pi" data-k="' + it.k + '" data-x="' + it.at[0] + '" data-y="' + it.at[1] + '">' + esc(it.label) + '</button>';
          }).join('')) +
          (disp === 2 ? '<span class="' + P + 'pginfo">' + INFO[info] + '</span>' : '') +
          '</div>' +
          '<div class="' + P + 'pbctl" role="group" aria-label="Playback controls">' +
            '<button type="button" data-act="disp">DISP/BACK</button><button type="button" data-act="up">Stick up</button><button type="button" data-act="zoom">Stick centre</button></div>' +
          '<p class="' + P + 'state">' + DISP[disp] + (disp === 2 ? ', ' + INFO[info] : '') + (zoom ? ', zoomed on the focus point' : '') + '</p>';
        stage.querySelectorAll('.' + P + 'pi').forEach(function (b) { b.style.left = b.dataset.x + '%'; b.style.top = b.dataset.y + '%'; });
        chips.innerHTML = PLAY.map(chip).join('');
        extra.innerHTML = '<p class="' + P + 'note">In playback the front dial shows other photos and the rear dial zooms. DISP/BACK changes how much you see; the focus stick pressed up pages through the photo information; its centre zooms on the focus point.</p>';
      }
      mark();
    }
    function mark() {
      stage.querySelectorAll('[data-for]').forEach(function (m) { m.classList.toggle(P + 'on', m.getAttribute('data-for') === sel); });
      root.querySelectorAll('.' + P + 'chips [data-k], .' + P + 'pi').forEach(function (b) { b.setAttribute('aria-pressed', String(b.dataset.k === sel)); });
    }
    function renderCard(anim) {
      if (!sel) { card.innerHTML = '<p class="' + P + 'hint">' + (scr === 'shoot' ? 'Tap anything on the screen, or a name below.' : 'Tap a label on the photo, or a name below.') + '</p>'; return; }
      var it = BY[sel];
      card.innerHTML = '<div class="' + P + 'head">' + (it.b ? '<span class="' + P + 'b' + (it.life ? ' ' + P + 'b-' + it.life : '') + '">' + it.b + '</span>' : '') + '<h3>' + esc(it.name) + '</h3></div>' +
        '<p class="' + P + 'one">' + esc(it.one) + '</p>' +
        '<button type="button" class="' + P + 'more" data-act="more" aria-expanded="' + more + '">' + (more ? 'Less' : 'More about it') + '</button>' +
        (more ? '<p class="' + P + 'detail">' + esc(it.more) + '</p>' : '');
      if (anim && !reduced()) { card.classList.remove(P + 'in'); void card.offsetWidth; card.classList.add(P + 'in'); }
    }
    function select(k) {
      if (!BY[k]) return;
      if (k !== sel) more = false;
      sel = k;
      if (seen.indexOf(k) < 0) {
        seen.push(k); saveSeen(seen); count();
        root.querySelectorAll('[data-k="' + k + '"]').forEach(function (b) { if (!b.classList.contains(P + 'pi')) b.classList.add(P + 'seen'); });
        if (!done && seen.length >= 8) { done = true; if (typeof opts.onDone === 'function') opts.onDone({ correct: true }); }
      }
      mark(); renderCard(true);
    }
    // nearest item on the shooting screen, within 26 px
    function nearest(x, y) {
      var svg = stage.querySelector('svg'); if (!svg) return null;
      var r = svg.getBoundingClientRect(), sc = r.width / VB[2];
      var px = VB[0] + (x - r.left) / sc, py = VB[1] + (y - r.top) / sc, best = null, bd = 1e9, ba = 1e12;
      SHOOT.forEach(function (it) {
        var s = it.box, dx = Math.max(s[0] - px, 0, px - s[2]), dy = Math.max(s[1] - py, 0, py - s[3]);
        var d = Math.sqrt(dx * dx + dy * dy), a = (s[2] - s[0]) * (s[3] - s[1]);
        if (d < bd - 0.01 || (Math.abs(d - bd) <= 0.01 && a < ba)) { best = it.k; bd = d; ba = a; }
      });
      return bd * sc <= 26 ? best : null;
    }

    on(root, 'click', function (e) {
      var a = e.target.closest('[data-act]');
      if (a) {
        if (a.dataset.act === 'more') { more = !more; renderCard(false); return; }
        if (a.dataset.act === 'disp') { disp = (disp + 1) % 3; zoom = false; }
        if (a.dataset.act === 'up') { disp = 2; info = (info + 1) % INFO.length; }
        if (a.dataset.act === 'zoom') { zoom = !zoom; }
        draw(); return;
      }
      var t = e.target.closest('[data-scr]');
      if (t) { if (t.dataset.scr !== scr) { scr = t.dataset.scr; sel = null; draw(); renderCard(false); } return; }
      var b = e.target.closest('[data-k]');
      if (b) { select(b.dataset.k); return; }
      if (scr === 'shoot' && e.target.closest('.' + P + 'stage')) { var k = nearest(e.clientX, e.clientY); if (k) select(k); }
    });

    if (opts.item && BY[opts.item]) { sel = opts.item; if (!SHOOT.concat(SOMETIMES).some(function (x) { return x.k === sel; })) scr = 'play'; }
    draw(); renderCard(false); count();
    return {
      destroy: function () {
        listeners.forEach(function (l) { l[0].removeEventListener(l[1], l[2]); });
        root.innerHTML = ''; root.classList.remove(P + 'root');
      }
    };
  }

  window.PocketWidgets = window.PocketWidgets || {};
  window.PocketWidgets.cameraScreen = { mount: mount, total: function () { return ALL.length; }, key: KEY,
    list: function () { return ALL.map(function (x) { return { id: x.k, name: x.name, line: x.one, text: x.more || '' }; }); } };
})();
