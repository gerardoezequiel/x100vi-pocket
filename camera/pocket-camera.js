/*
 * X100VI Pocket: interactive camera module.
 *
 *   var cam = PocketCamera.mount(element, { mode: 'explore' | 'drill' | 'simulator', onAnswer: fn, switcher: true })
 *   cam.setMode('drill'); cam.getState(); cam.destroy();
 *
 * Plain script, no libraries, no external requests. Works under the app's CSP
 * (no inline style attributes, no <style> in the SVG: all styling is in pocket-camera.css,
 * and JS only writes element.style through the CSSOM).
 * Settings and numbers come only from /tmp/x100vi-manual/FACTS.md (section numbers in comments).
 * The camera is the top view from art/camera/cam-top.svg, restyled in black (see CAMERA-READY.md).
 */
(function () {
  'use strict';

  var VERSION = '1.0.0';
  var here = document.currentScript && document.currentScript.src;
  var BASE = new URL('.', here || location.href).href;
  function abs(p) { return new URL(p, BASE).href; }
  var mq = window.matchMedia ? window.matchMedia('(prefers-reduced-motion: reduce)') : null;
  function reduced() { return !!(mq && mq.matches); }

  /* ART:BEGIN */
  var ART_TOP = "<rect class=\"pc-out pc-lug\" x=\"47.6\" y=\"170.6\" width=\"35.2\" height=\"17.3\" rx=\"5.1\" /> <rect class=\"pc-out pc-lug\" x=\"777.2\" y=\"169.9\" width=\"33.9\" height=\"17.9\" rx=\"5.1\" /> <g data-ctl=\"focus-switch\"><path class=\"pc-tint\" d=\"M89.2,141.8 C77.7,146.9 70.6,159.7 69.4,174.4 L71.3,209 L89.2,209 Z\" /></g> <g data-ctl=\"viewfinder\"><path class=\"pc-tint\" d=\"M98.8,284.5 L98.8,307.5 L107.1,312.6 L124.4,316.5 L129.5,326.1 L136.6,331.2 L139.8,340.2 Q141.7,344 146.8,344 L241.5,344 Q246.6,344 247.9,339.5 L251.1,331.2 L258.8,327.4 L265.8,317.1 L293.4,316.5 L293.4,284.5 Z\" /><path class=\"pc-det\" d=\"M136.6,331.2 L251.1,331.2\" /></g> <path class=\"pc-skin\" d=\"M105.2,132.2 L598,132.2 C621.7,130.9 630,115.5 646,113.6 L694,113.6 C716.4,116.2 745.2,124.5 761.2,137.3 C777.2,150.1 786.2,166.1 786.2,188.5 L786.2,258.9 C786.2,290.9 767.6,321 738.8,321 C729.2,321 726,315.8 713.2,315.8 L293.4,315.8 L293.4,285.8 L98.8,285.8 L98.8,305 C82.8,294.1 73.8,278.1 73.8,252.5 L73.8,169.3 C73.8,150.1 86,132.2 105.2,132.2 Z\" /> <path class=\"pc-out\" d=\"M105.2,132.2 L598,132.2 C621.7,130.9 630,115.5 646,113.6 L694,113.6 C716.4,116.2 745.2,124.5 761.2,137.3 C777.2,150.1 786.2,166.1 786.2,188.5 L786.2,236.5 C786.2,274.9 764.4,296 735.6,296 L542.3,296 C521.2,296 521.2,285.8 505.2,285.8 L121.2,285.8 C95.6,285.8 73.8,268.5 73.8,236.5 L73.8,169.3 C73.8,150.1 86,132.2 105.2,132.2 Z\" /> <path class=\"pc-det\" d=\"M503.3,133.4 L503.3,156.5\" /> <path class=\"pc-det\" d=\"M503.3,270.4 L503.3,285.1\" /> <g data-ctl=\"diopter\"><rect class=\"pc-tint\" x=\"98.8\" y=\"286.4\" width=\"16.6\" height=\"28.2\" rx=\"2.6\" /><path class=\"pc-det\" d=\"M100.1,290.9 L114.2,290.9\" /><path class=\"pc-det\" d=\"M100.1,295.4 L114.2,295.4\" /><path class=\"pc-det\" d=\"M100.1,299.8 L114.2,299.8\" /><path class=\"pc-det\" d=\"M100.1,304.3 L114.2,304.3\" /><path class=\"pc-det\" d=\"M100.1,308.8 L114.2,308.8\" /><path class=\"pc-det\" d=\"M100.1,313.3 L114.2,313.3\" /></g> <path class=\"pc-out pc-lens\" d=\"M224.9,8.6 L511,8.6 L519.9,18.9 L521.2,41.9 L214.6,41.9 L215.9,18.9 Z\" /> <path class=\"pc-det\" d=\"M215.9,18.9 L519.9,18.9\" /> <path class=\"pc-det\" d=\"M215.3,32.3 L521.2,32.3\" /> <rect class=\"pc-out pc-lens\" x=\"205.7\" y=\"117.4\" width=\"324.5\" height=\"14.7\" rx=\"1.3\" /> <rect class=\"pc-out pc-lens\" x=\"210.8\" y=\"77.8\" width=\"314.2\" height=\"15.4\" rx=\"0.6\" /> <g data-ctl=\"control-ring\"><rect class=\"pc-tint\" x=\"210.2\" y=\"41.9\" width=\"315.5\" height=\"35.8\" rx=\"1.9\" /><path class=\"pc-knurl\" d=\"M210.8,54.5L217.8,43.2M210.8,65.2L217.8,76.5M210.8,65.7L224.9,43.2M210.8,54L224.9,76.5M211.1,76.5L231.9,43.2M211.1,43.2L231.9,76.5M218.2,76.5L239,43.2M218.2,43.2L239,76.5M225.2,76.5L246,43.2M225.2,43.2L246,76.5M232.2,76.5L253,43.2M232.2,43.2L253,76.5M239.3,76.5L260.1,43.2M239.3,43.2L260.1,76.5M246.3,76.5L267.1,43.2M246.3,43.2L267.1,76.5M253.4,76.5L274.2,43.2M253.4,43.2L274.2,76.5M260.4,76.5L281.2,43.2M260.4,43.2L281.2,76.5M267.4,76.5L288.2,43.2M267.4,43.2L288.2,76.5M274.5,76.5L295.3,43.2M274.5,43.2L295.3,76.5M281.5,76.5L302.3,43.2M281.5,43.2L302.3,76.5M288.6,76.5L309.4,43.2M288.6,43.2L309.4,76.5M295.6,76.5L316.4,43.2M295.6,43.2L316.4,76.5M302.6,76.5L323.4,43.2M302.6,43.2L323.4,76.5M309.7,76.5L330.5,43.2M309.7,43.2L330.5,76.5M316.7,76.5L337.5,43.2M316.7,43.2L337.5,76.5M323.8,76.5L344.6,43.2M323.8,43.2L344.6,76.5M330.8,76.5L351.6,43.2M330.8,43.2L351.6,76.5M337.8,76.5L358.6,43.2M337.8,43.2L358.6,76.5M344.9,76.5L365.7,43.2M344.9,43.2L365.7,76.5M351.9,76.5L372.7,43.2M351.9,43.2L372.7,76.5M359,76.5L379.8,43.2M359,43.2L379.8,76.5M366,76.5L386.8,43.2M366,43.2L386.8,76.5M373,76.5L393.8,43.2M373,43.2L393.8,76.5M380.1,76.5L400.9,43.2M380.1,43.2L400.9,76.5M387.1,76.5L407.9,43.2M387.1,43.2L407.9,76.5M394.2,76.5L415,43.2M394.2,43.2L415,76.5M401.2,76.5L422,43.2M401.2,43.2L422,76.5M408.2,76.5L429,43.2M408.2,43.2L429,76.5M415.3,76.5L436.1,43.2M415.3,43.2L436.1,76.5M422.3,76.5L443.1,43.2M422.3,43.2L443.1,76.5M429.4,76.5L450.2,43.2M429.4,43.2L450.2,76.5M436.4,76.5L457.2,43.2M436.4,43.2L457.2,76.5M443.4,76.5L464.2,43.2M443.4,43.2L464.2,76.5M450.5,76.5L471.3,43.2M450.5,43.2L471.3,76.5M457.5,76.5L478.3,43.2M457.5,43.2L478.3,76.5M464.6,76.5L485.4,43.2M464.6,43.2L485.4,76.5M471.6,76.5L492.4,43.2M471.6,43.2L492.4,76.5M478.6,76.5L499.4,43.2M478.6,43.2L499.4,76.5M485.7,76.5L506.5,43.2M485.7,43.2L506.5,76.5M492.7,76.5L513.5,43.2M492.7,43.2L513.5,76.5M499.8,76.5L520.6,43.2M499.8,43.2L520.6,76.5M506.8,76.5L525,47.3M506.8,43.2L525,72.4M513.8,76.5L525,58.6M513.8,43.2L525,61.1M520.9,76.5L525,69.8M520.9,43.2L525,49.9\" /></g> <g data-ctl=\"aperture\"><path class=\"pc-tint\" d=\"M210.8,83.5 L199.3,84.8 L191,89.9 L191,102.1 L209.5,115.5 Z\" /><path class=\"pc-tint\" d=\"M525,83.5 L536.6,84.8 L544.9,89.9 L544.9,102.1 L526.3,115.5 Z\" /><rect class=\"pc-tint\" x=\"207.6\" y=\"93.1\" width=\"320.6\" height=\"24.3\" rx=\"1.3\" /><g clip-path=\"url(#pcg-apclip)\"><g class=\"pc-apnums\"><text class=\"pc-engraving\" x=\"272.5\" y=\"110.5\" font-size=\"14.7\">A</text><text class=\"pc-engraving\" x=\"301.8\" y=\"110.5\" font-size=\"14.7\">16</text><text class=\"pc-engraving\" x=\"334.1\" y=\"110.5\" font-size=\"14.7\">11</text><text class=\"pc-engraving\" x=\"367.9\" y=\"110.5\" font-size=\"14.7\">8</text><text class=\"pc-engraving\" x=\"401.7\" y=\"110.5\" font-size=\"14.7\">5.6</text><text class=\"pc-engraving\" x=\"434\" y=\"110.5\" font-size=\"14.7\">4</text><text class=\"pc-engraving\" x=\"463.3\" y=\"110.5\" font-size=\"14.7\">2.8</text><text class=\"pc-engraving\" x=\"488.3\" y=\"110.5\" font-size=\"14.7\">2</text></g></g></g> <rect class=\"pc-dark\" x=\"365\" y=\"83.5\" width=\"5.8\" height=\"9\" rx=\"0\" /> <g data-ctl=\"vf-selector\"><path class=\"pc-tint\" d=\"M525.7,130.9 L528.2,119.4 Q529.5,115.5 533.4,115.5 L578.2,115.5 Q581.4,115.5 582,118.7 L585.2,130.9 Z\" /><path class=\"pc-tint\" d=\"M547.4,130.9 L547.4,125.1 Q547.4,118.1 555.1,118.1 Q562.8,118.1 562.8,125.1 L562.8,130.9 Z\" /></g> <g data-ctl=\"hot-shoe\"><rect class=\"pc-tint\" x=\"350.3\" y=\"180.8\" width=\"118.4\" height=\"112\" rx=\"1.9\" /><path class=\"pc-det\" d=\"M374,182.1 L374,275.5\" /><path class=\"pc-det\" d=\"M445,182.1 L445,275.5\" /><path class=\"pc-det\" d=\"M351,276.8 L468.1,276.8\" /><rect class=\"pc-det\" x=\"388.1\" y=\"205.1\" width=\"42.9\" height=\"75.5\" rx=\"5.1\" /><circle class=\"pc-det\" cx=\"409.2\" cy=\"231.4\" r=\"10.9\" /></g> <circle class=\"pc-dark pc-hole\" cx=\"369.5\" cy=\"158.4\" r=\"2.6\" /> <circle class=\"pc-dark pc-hole\" cx=\"448.9\" cy=\"158.4\" r=\"2.6\" /> <text class=\"pc-engraving pc-logo\" x=\"178.8\" y=\"216.7\" font-size=\"21.8\">X100VI</text> <circle class=\"pc-det\" cx=\"327.9\" cy=\"235.8\" r=\"5.1\" /> <path class=\"pc-det\" d=\"M319.6,235.8 L336.2,235.8\" /> <g data-ctl=\"shutter-iso-dial\"><g class=\"pc-rot\"><circle class=\"pc-tint\" cx=\"553.2\" cy=\"213.8\" r=\"69.1\" /><path class=\"pc-knurl\" d=\"M617.8,213.8L622.3,213.8M617.7,218L622.2,218.3M617.3,222.2L621.7,222.8M616.6,226.4L621,227.2M615.6,230.5L620,231.6M614.4,234.5L618.7,236M612.9,238.5L617.1,240.2M611.2,242.3L615.2,244.3M609.2,246.1L613.1,248.3M606.9,249.7L610.7,252.2M604.5,253.1L608,255.8M601.8,256.4L605.2,259.3M598.9,259.5L602.1,262.6M595.8,262.4L598.8,265.7M592.6,265L595.3,268.6M589.1,267.5L591.6,271.2M585.5,269.7L587.8,273.6M581.8,271.7L583.8,275.8M577.9,273.5L579.7,277.6M574,275L575.4,279.2M569.9,276.2L571.1,280.5M565.8,277.2L566.7,281.6M561.6,277.8L562.2,282.3M557.4,278.3L557.7,282.7M553.2,278.4L553.2,282.9M549,278.3L548.7,282.7M544.8,277.8L544.2,282.3M540.6,277.2L539.7,281.6M536.5,276.2L535.3,280.5M532.4,275L531,279.2M528.5,273.5L526.7,277.6M524.6,271.7L522.6,275.8M520.9,269.7L518.6,273.6M517.3,267.5L514.8,271.2M513.8,265L511.1,268.6M510.6,262.4L507.6,265.7M507.5,259.5L504.3,262.6M504.6,256.4L501.2,259.3M501.9,253.1L498.4,255.8M499.5,249.7L495.7,252.2M497.2,246.1L493.3,248.3M495.2,242.3L491.2,244.3M493.5,238.5L489.3,240.2M492,234.5L487.7,236M490.8,230.5L486.4,231.6M489.8,226.4L485.4,227.2M489.1,222.2L484.7,222.8M488.7,218L484.2,218.3M488.6,213.8L484.1,213.8M488.7,209.5L484.2,209.2M489.1,205.3L484.7,204.7M489.8,201.1L485.4,200.3M490.8,197L486.4,195.9M492,193L487.7,191.5M493.5,189L489.3,187.3M495.2,185.2L491.2,183.2M497.2,181.4L493.3,179.2M499.5,177.8L495.7,175.4M501.9,174.4L498.4,171.7M504.6,171.1L501.2,168.2M507.5,168.1L504.3,164.9M510.6,165.2L507.6,161.8M513.8,162.5L511.1,158.9M517.3,160L514.8,156.3M520.9,157.8L518.6,153.9M524.6,155.8L522.6,151.8M528.5,154L526.7,149.9M532.4,152.6L531,148.3M536.5,151.3L535.3,147M540.6,150.4L539.7,146M544.8,149.7L544.2,145.2M549,149.3L548.7,144.8M553.2,149.1L553.2,144.6M557.4,149.3L557.7,144.8M561.6,149.7L562.2,145.2M565.8,150.4L566.7,146M569.9,151.3L571.1,147M574,152.6L575.4,148.3M577.9,154L579.7,149.9M581.8,155.8L583.8,151.8M585.5,157.8L587.8,153.9M589.1,160L591.6,156.3M592.6,162.5L595.3,158.9M595.8,165.2L598.8,161.8M598.9,168.1L602.1,164.9M601.8,171.1L605.2,168.2M604.5,174.4L608,171.7M606.9,177.8L610.7,175.4M609.2,181.4L613.1,179.2M611.2,185.2L615.2,183.2M612.9,189L617.1,187.3M614.4,193L618.7,191.5M615.6,197L620,195.9M616.6,201.1L621,200.3M617.3,205.3L621.7,204.7M617.7,209.5L622.2,209.2\" /><circle class=\"pc-tint\" cx=\"553.2\" cy=\"213.8\" r=\"60.2\" /><path class=\"pc-det\" d=\"M535.9,165.4 L545.5,190.4 L532.1,203.8 L506.5,193 Q515.4,174.4 535.9,165.4 Z\" /><rect class=\"pc-dark\" x=\"511.6\" y=\"169.3\" width=\"7\" height=\"5.1\" rx=\"0.6\" /><text class=\"pc-engraving\" x=\"534.6\" y=\"176.9\" font-size=\"7\" transform=\"rotate(62 534.6 174.4)\">160</text><text class=\"pc-engraving\" x=\"526.3\" y=\"185.2\" font-size=\"7\" transform=\"rotate(62 526.3 182.7)\">125</text><text class=\"pc-engraving\" x=\"514.8\" y=\"194.7\" font-size=\"12.2\" transform=\"rotate(45 514.8 190.4)\">A</text><text class=\"pc-engraving pc-start\" x=\"572.7\" y=\"164.1\" font-size=\"10.9\" transform=\"rotate(110 572.7 160.2)\">B</text><text class=\"pc-engraving pc-start\" x=\"586.3\" y=\"171.3\" font-size=\"10.9\" transform=\"rotate(125.5 586.3 167.4)\">T</text><text class=\"pc-engraving pc-start\" x=\"597.5\" y=\"181.8\" font-size=\"10.9\" transform=\"rotate(141 597.5 177.9)\">1</text><text class=\"pc-engraving pc-start\" x=\"605.4\" y=\"194.9\" font-size=\"10.9\" transform=\"rotate(156.5 605.4 191)\">2</text><text class=\"pc-engraving pc-start\" x=\"609.6\" y=\"209.7\" font-size=\"10.9\" transform=\"rotate(172 609.6 205.8)\">4</text><text class=\"pc-engraving pc-start\" x=\"609.7\" y=\"225.1\" font-size=\"10.9\" transform=\"rotate(187.5 609.7 221.2)\">8</text><text class=\"pc-engraving pc-start\" x=\"605.6\" y=\"239.9\" font-size=\"10.9\" transform=\"rotate(203 605.6 236)\">15</text><text class=\"pc-engraving pc-start\" x=\"597.8\" y=\"253.1\" font-size=\"10.9\" transform=\"rotate(218.5 597.8 249.2)\">30</text><text class=\"pc-engraving pc-start\" x=\"586.7\" y=\"263.7\" font-size=\"10.9\" transform=\"rotate(234 586.7 259.8)\">60</text><text class=\"pc-engraving pc-start\" x=\"573.1\" y=\"271\" font-size=\"10.9\" transform=\"rotate(249.5 573.1 267.1)\">125</text><text class=\"pc-engraving pc-start\" x=\"558.2\" y=\"274.4\" font-size=\"10.9\" transform=\"rotate(265 558.2 270.5)\">250</text><text class=\"pc-engraving pc-start\" x=\"542.8\" y=\"273.6\" font-size=\"10.9\" transform=\"rotate(280.5 542.8 269.8)\">500</text><text class=\"pc-engraving pc-start\" x=\"528.2\" y=\"268.8\" font-size=\"10.9\" transform=\"rotate(296 528.2 265)\">1000</text><text class=\"pc-engraving pc-start\" x=\"515.5\" y=\"260.3\" font-size=\"10.9\" transform=\"rotate(311.5 515.5 256.4)\">2000</text><text class=\"pc-engraving pc-start\" x=\"505.4\" y=\"248.6\" font-size=\"10.9\" transform=\"rotate(327 505.4 244.8)\">4000</text><text class=\"pc-engraving\" x=\"503.3\" y=\"219.9\" font-size=\"17.3\">A</text></g></g> <rect class=\"pc-dark\" x=\"471.3\" y=\"210.2\" width=\"10.2\" height=\"7\" rx=\"2.6\" /> <path class=\"pc-out pc-collar\" d=\"M631.9,120.6 Q662,82.2 695.9,120.6 Z\" /> <path class=\"pc-knurl\" d=\"M637.7,115.5 L637.7,121.3\" /><path class=\"pc-knurl\" d=\"M642.8,110.7 L642.8,116.4\" /><path class=\"pc-knurl\" d=\"M647.9,106.9 L647.9,112.7\" /><path class=\"pc-knurl\" d=\"M653,104.2 L653,110\" /><path class=\"pc-knurl\" d=\"M658.2,102.6 L658.2,108.4\" /><path class=\"pc-knurl\" d=\"M663.3,102.1 L663.3,107.8\" /><path class=\"pc-knurl\" d=\"M668.4,102.6 L668.4,108.4\" /><path class=\"pc-knurl\" d=\"M673.5,104.2 L673.5,110\" /><path class=\"pc-knurl\" d=\"M678.6,106.9 L678.6,112.7\" /><path class=\"pc-knurl\" d=\"M683.8,110.7 L683.8,116.4\" /><path class=\"pc-knurl\" d=\"M688.9,115.5 L688.9,121.3\" /> <g data-ctl=\"power\"><path class=\"pc-tint\" d=\"M661.4,105.3 Q679.3,105.9 694.6,123.2 L684.4,133.4 L662.6,118.1 Z\" /><circle class=\"pc-tint\" cx=\"662\" cy=\"155.2\" r=\"39\" /><circle class=\"pc-det\" cx=\"662\" cy=\"155.2\" r=\"30.7\" /><path class=\"pc-dark\" d=\"M644.7,187.2 L651.1,190.4 L646,194.9 Z\" /></g> <g data-ctl=\"shutter-button\"><circle class=\"pc-tint\" cx=\"662\" cy=\"155.2\" r=\"21.1\" /><circle class=\"pc-det\" cx=\"662\" cy=\"155.2\" r=\"9\" /></g> <text class=\"pc-engraving\" x=\"636.4\" y=\"208.6\" font-size=\"13.4\">ON</text> <text class=\"pc-engraving\" x=\"667.8\" y=\"211.8\" font-size=\"13.4\">OFF</text> <g data-ctl=\"fn1\"><circle class=\"pc-tint\" cx=\"739.4\" cy=\"158.4\" r=\"13.8\" /></g> <rect class=\"pc-dark\" x=\"655.6\" y=\"236.5\" width=\"30.1\" height=\"11.5\" rx=\"5.1\" /> <g data-ctl=\"exp-dial\"><g class=\"pc-rot\"><circle class=\"pc-tint\" cx=\"731.4\" cy=\"242.2\" r=\"50.6\" /><path class=\"pc-knurl\" d=\"M778.2,242.2L782,242.2M778,246.1L781.8,246.4M777.5,249.9L781.3,250.6M776.7,253.7L780.5,254.7M775.6,257.4L779.3,258.7M774.2,261L777.7,262.5M772.5,264.5L775.9,266.3M770.6,267.8L773.8,269.9M768.3,270.9L771.3,273.3M765.8,273.9L768.6,276.5M763.1,276.6L765.7,279.4M760.1,279.1L762.5,282.1M757,281.4L759.1,284.6M753.7,283.3L755.5,286.7M750.2,285L751.7,288.5M746.6,286.4L747.9,290.1M742.9,287.5L743.9,291.3M739.1,288.3L739.8,292.1M735.3,288.8L735.6,292.6M731.4,289L731.4,292.8M727.6,288.8L727.3,292.6M723.8,288.3L723.1,292.1M720,287.5L719,291.3M716.3,286.4L715,290.1M712.7,285L711.1,288.5M709.2,283.3L707.4,286.7M705.9,281.4L703.8,284.6M702.7,279.1L700.4,282.1M699.8,276.6L697.2,279.4M697.1,273.9L694.2,276.5M694.6,270.9L691.5,273.3M692.3,267.8L689.1,269.9M690.4,264.5L687,266.3M688.7,261L685.1,262.5M687.3,257.4L683.6,258.7M686.1,253.7L682.4,254.7M685.4,249.9L681.6,250.6M684.9,246.1L681.1,246.4M684.7,242.2L680.9,242.2M684.9,238.4L681.1,238.1M685.4,234.6L681.6,233.9M686.1,230.8L682.4,229.8M687.3,227.1L683.6,225.8M688.7,223.5L685.1,221.9M690.4,220L687,218.2M692.3,216.7L689.1,214.6M694.6,213.5L691.5,211.2M697.1,210.6L694.2,208M699.8,207.9L697.2,205M702.7,205.4L700.4,202.3M705.9,203.1L703.8,199.9M709.2,201.2L707.4,197.8M712.7,199.5L711.1,195.9M716.3,198.1L715,194.4M720,196.9L719,193.2M723.8,196.2L723.1,192.4M727.6,195.7L727.3,191.9M731.4,195.5L731.4,191.7M735.3,195.7L735.6,191.9M739.1,196.2L739.8,192.4M742.9,196.9L743.9,193.2M746.6,198.1L747.9,194.4M750.2,199.5L751.7,195.9M753.7,201.2L755.5,197.8M757,203.1L759.1,199.9M760.1,205.4L762.5,202.3M763.1,207.9L765.7,205M765.8,210.6L768.6,208M768.3,213.5L771.3,211.2M770.6,216.7L773.8,214.6M772.5,220L775.9,218.2M774.2,223.5L777.7,221.9M775.6,227.1L779.3,225.8M776.7,230.8L780.5,229.8M777.5,234.6L781.3,233.9M778,238.4L781.8,238.1\" /><circle class=\"pc-tint\" cx=\"731.4\" cy=\"242.2\" r=\"46.4\" /><path class=\"pc-det\" d=\"M686.6,242.2 L690.5,242.2\" /><path class=\"pc-det\" d=\"M688.5,229.6 L692.1,230.7\" /><path class=\"pc-det\" d=\"M693.8,218 L697,220.1\" /><path class=\"pc-det\" d=\"M702.2,208.3 L704.7,211.2\" /><path class=\"pc-det\" d=\"M712.9,201.4 L714.5,204.9\" /><path class=\"pc-det\" d=\"M725.2,197.9 L725.7,201.7\" /><path class=\"pc-det\" d=\"M738,197.9 L737.4,201.7\" /><path class=\"pc-det\" d=\"M750.2,201.6 L748.6,205.1\" /><path class=\"pc-det\" d=\"M760.9,208.5 L758.4,211.4\" /><path class=\"pc-det\" d=\"M769.3,218.2 L766,220.3\" /><path class=\"pc-det\" d=\"M688.5,254.9 L692.1,253.8\" /><path class=\"pc-det\" d=\"M693.8,266.5 L697,264.4\" /><path class=\"pc-det\" d=\"M702.2,276.2 L704.7,273.2\" /><path class=\"pc-det\" d=\"M712.9,283 L714.5,279.5\" /><path class=\"pc-det\" d=\"M725.2,286.6 L725.7,282.8\" /><path class=\"pc-det\" d=\"M738,286.6 L737.4,282.8\" /><path class=\"pc-det\" d=\"M750.2,282.9 L748.6,279.4\" /><path class=\"pc-det\" d=\"M760.9,275.9 L758.4,273.1\" /><path class=\"pc-det\" d=\"M769.3,266.2 L766,264.2\" /><path class=\"pc-det\" d=\"M776.2,242.2 L772.4,242.2\" /><text class=\"pc-engraving\" x=\"698.2\" y=\"246.8\" font-size=\"12.8\">0</text><text class=\"pc-engraving\" x=\"709.7\" y=\"221.6\" font-size=\"12.8\" transform=\"rotate(49.2 709.7 217)\">+1</text><text class=\"pc-engraving\" x=\"736.3\" y=\"213.9\" font-size=\"12.8\" transform=\"rotate(98.4 736.3 209.3)\">+2</text><text class=\"pc-engraving\" x=\"759.5\" y=\"229\" font-size=\"12.8\" transform=\"rotate(147.6 759.5 224.4)\">+3</text><text class=\"pc-engraving\" x=\"764.7\" y=\"246.8\" font-size=\"12.8\" transform=\"rotate(180 764.7 242.2)\">C</text><text class=\"pc-engraving\" x=\"759.5\" y=\"264.6\" font-size=\"12.8\" transform=\"rotate(212.4 759.5 260.1)\">\u22123</text><text class=\"pc-engraving\" x=\"736.3\" y=\"279.7\" font-size=\"12.8\" transform=\"rotate(261.6 736.3 275.2)\">\u22122</text><text class=\"pc-engraving\" x=\"709.7\" y=\"272\" font-size=\"12.8\" transform=\"rotate(310.8 709.7 267.4)\">\u22121</text></g></g> <g data-ctl=\"drive-delete\"><path class=\"pc-tint\" d=\"M407.3,306.2 Q407.3,299.2 422,299.2 Q436.7,299.2 436.7,306.2 Z\" /></g> <g data-ctl=\"ael-afl\"><path class=\"pc-tint\" d=\"M512.9,306.2 Q512.9,299.2 527.6,299.2 Q542.3,299.2 542.3,306.2 Z\" /></g> <g data-ctl=\"rear-dial\"><rect class=\"pc-tint\" x=\"611.4\" y=\"301.1\" width=\"69.1\" height=\"8.3\" rx=\"1.9\" /><path class=\"pc-tint\" d=\"M617.8,301.8 Q646,324.8 674.2,301.8 Z\" /><path class=\"pc-knurl\" d=\"M625.5,304.3 L625.5,307.2\" /><path class=\"pc-knurl\" d=\"M630,304.3 L630,307.8\" /><path class=\"pc-knurl\" d=\"M634.5,304.3 L634.5,308.5\" /><path class=\"pc-knurl\" d=\"M639,304.3 L639,309.1\" /><path class=\"pc-knurl\" d=\"M643.4,304.3 L643.4,309.7\" /><path class=\"pc-knurl\" d=\"M647.9,304.3 L647.9,309.8\" /><path class=\"pc-knurl\" d=\"M652.4,304.3 L652.4,309.2\" /><path class=\"pc-knurl\" d=\"M656.9,304.3 L656.9,308.6\" /><path class=\"pc-knurl\" d=\"M661.4,304.3 L661.4,307.9\" /><path class=\"pc-knurl\" d=\"M665.8,304.3 L665.8,307.3\" /></g> <g data-ctl=\"focus-stick\"><path class=\"pc-tint\" d=\"M584.6,315.8 L611.4,315.8 L608.2,323.5 Q607.6,326.1 604.4,326.1 L591.6,326.1 Q588.4,326.1 587.8,323.5 Z\" /></g> ";
  /* ART:END */

  // ------------------------------------------------------------------ facts
  var LIFE_NAME = { A: 'Aperture', L: 'Look', I: 'ISO mode', F: 'Focus', E: 'Exposure' };

  // Aperture ring, left to right as seen from above (cam-top.svg text positions).
  var AP = ['A', '16', '11', '8', '5.6', '4', '2.8', '2'];
  var AP_X = [272.5, 301.8, 334.1, 367.9, 401.7, 434, 463.3, 488.3];
  var AP_INDEX = 367.9;
  // FACTS 10: sharp zone when focused at 3 m.
  var ZONE = { '2': [2.5, 3.8], '2.8': [2.3, 4.3], '4': [2.1, 5.2], '5.6': [1.9, 7.5], '8': [1.6, 20.7], '11': [1.4, Infinity] };

  // FACTS 5 (names, film simulation as listed in data/looks.json, best for, exposure dial start).
  var LOOKS = [
    { slot: 'C1', name: 'EASY REALA ACE', film: 'REALA ACE', best: 'Everyday, any light, day or night', dial: '+1/3' },
    { slot: 'C2', name: 'KODACHROME 64', film: 'CLASSIC CHROME', best: 'Strong sun; first choice on snow', dial: '0 (+2/3 on snow)' },
    { slot: 'C3', name: 'APPALACHIAN NEGATIVE', film: 'NOSTALGIC Neg.', best: 'Warm, mixed light, souks', dial: '+2/3' },
    { slot: 'C4', name: 'TRI-X 400', film: 'ACROS+R FILTER', best: 'Black and white, any light', dial: '+1/3' },
    { slot: 'C5', name: 'PACIFIC BLUES', film: 'CLASSIC Neg.', best: 'Coast, in sun or cloud', dial: '+2/3 to +1' },
    { slot: 'C6', name: 'FLUORESCENT NIGHT', film: 'NOSTALGIC Neg.', best: 'Special effect for lamps at night (green tint)', dial: '-1/3 to -2/3 at night' },
    { slot: 'C7', name: 'TMAX P3200', film: 'ACROS', best: 'Night and dark places in black and white', dial: '0' }
  ];

  // FACTS 4 and 11 (walker 1.4 m/s, scooter 8 m/s).
  var ISO = [
    { name: 'AUTO1', min: '1/250', use: 'Normal, and dark places with people moving', walker: '5.6 mm', scooter: '3.2 cm', mm: 5.6 },
    { name: 'AUTO2', min: '1/125', use: 'Dark, people still', walker: '11.2 mm', scooter: '6.4 cm', mm: 11.2 },
    { name: 'AUTO3', min: '1/500', use: 'Fast action in daylight', walker: '2.8 mm', scooter: '1.6 cm', mm: 2.8 }
  ];
  // A simple walking figure (original drawing), used as a small icon.
  var WALKER = '<svg class="pc-walker" viewBox="0 0 24 48" aria-hidden="true"><circle cx="13" cy="6" r="5"/><path d="M9 14h8l3 14-3 1-2-8-1 10 4 15h-4l-4-13-3 13H3l3-16 1-12-3 8-3-1z"/></svg>';

  // FACTS 2, focus switch from top to bottom on the body: M, C, S.
  var FOCUS = ['M', 'C', 'S'];
  var FOCUS_SAY = {
    M: 'M by day: point at something about 3 m away, press AEL/AFL once with your thumb, then just shoot.',
    C: 'C for one moving person, with face detection (Fn2). Keep half-pressing the shutter button.',
    S: 'S in the dark: half-press the shutter button to focus, then press fully.'
  };

  // FACTS 9 starting points. Values: a = aperture, l = look index, i = ISO index, f = focus, e = exposure in thirds.
  // ok* lists what also counts as right; "for black and white use C4 in any row".
  var STARTS = [
    { id: 'day', name: document.documentElement.getAttribute('data-look') === 'v2' ? 'Normal day' : 'Daytime street', a: '8', l: 0, i: 0, f: 'M', e: 0 },
    { id: 'sun', name: 'Strong sun', a: '8', l: 1, i: 0, f: 'M', e: 0 },
    { id: 'snow', name: 'Snow', a: '8', l: 1, i: 0, f: 'M', e: 2, okL: [1, 3], note: 'C2, or C4 for harder contrast; dial at +2/3 on snow.' },
    { id: 'coast', name: 'Coast', a: '8', l: 4, i: 0, f: 'M', e: 2, okL: [4, 1], okE: [2, 3], note: 'C5 (C2 for stronger colour), dial +2/3 to +1.' },
    { id: 'souk', name: 'Souk, people still', a: '2', l: 2, i: 1, f: 'S', e: 0, okL: [2, 0], note: 'C3 (C1 where very dark).' },
    { id: 'night', name: 'Night, people still', a: '2', l: 0, i: 1, f: 'S', e: 0, okL: [0, 5], note: 'C1 (C6 for the green night look, dial -1/3 to -2/3).' },
    { id: 'dark', name: 'Dark, people moving', a: '2', l: 0, i: 0, f: 'S', e: 0 },
    { id: 'fast', name: 'Fast, daylight', a: '8', l: 0, i: 2, f: 'M', e: 0 },
    { id: 'one', name: 'One person, by day', a: '4', l: 0, i: 0, f: 'C', e: 0, note: 'f/4 by day, f/2 in the dark; turn face detection on with Fn2.' }
  ];
  var LEAVING = { a: '8', l: 0, i: 0, f: 'M', e: 0 }; // FACTS 2: before leaving

  // Controls on the top view. shape: ['c', cx, cy, r] or ['r', x1, y1, x2, y2] in cam-top.svg units.
  var CTL = {
    'aperture': { life: 'A', name: 'Aperture ring', short: 'How much is sharp', where: 'On the lens, the ring nearest the body.',
      does: 'Sets how much of the street is sharp. f/8 by day, f/2 in the dark (f/2.8 where there is a little more light).', shape: ['r', 191, 83, 545, 118], kind: 'ring' },
    'fn1': { life: 'L', name: 'Fn1 button', short: 'Changes the look', where: 'On top, in front of the exposure dial.',
      does: 'SELECT CUSTOM SETTING: one press opens C1 to C7. Each look brings back all its stored settings.', shape: ['c', 739.4, 158.4, 13.8], kind: 'fn1' },
    'rear-dial': { life: 'I', name: 'Rear command dial', short: 'Press, turn, press', where: 'On the back, top right, under your thumb.',
      does: 'Press it to open ISO AUTO SETTING, turn it to pick AUTO1, AUTO2 or AUTO3, then press again.', shape: ['r', 611, 299, 681, 316], kind: 'rear',
      check: 'Recommended setup, not yet confirmed on your camera: check once that pressing the rear dial opens AUTO1, AUTO2, AUTO3. If not: SET UP > BUTTON/DIAL SETTING > FUNCTION (Fn) SETTING.' },
    'focus-switch': { life: 'F', name: 'Focus switch S/C/M', short: 'How it focuses', where: 'On the left side of the body.',
      does: 'M by day with AEL/AFL. S in the dark with a half-press. C for one moving person, with face detection (Fn2).', shape: ['r', 62, 140, 92, 212], kind: 'switch' },
    'ael-afl': { life: 'F', name: 'AEL/AFL button', short: 'Focus with your thumb', where: 'On the back, between DRIVE/DELETE and the rear dial.',
      does: 'Set to AF-ON: focus with your thumb, so the shutter never waits for focus in M.', shape: ['r', 511, 297, 544, 308], kind: 'ael',
      check: 'Recommended setup, not yet confirmed on your camera: check once that with the switch on M, AEL/AFL makes the camera focus.' },
    'exp-dial': { life: 'E', name: 'Exposure dial', short: 'Brighter or darker', where: 'On top, in the right corner.',
      does: 'Start at 0. Plus makes the photo brighter, minus darker, in thirds of a stop. Each look has its own start.', shape: ['c', 731.4, 242.2, 50.6], kind: 'exp' },
    'shutter-iso-dial': { n: 1, name: 'Shutter speed and ISO dial', short: 'Leave on A', where: 'On top, next to the hot shoe.',
      does: 'Leave the shutter speed dial and the ISO dial on A. Your ISO mode on the rear dial sets the slowest shutter speed.', shape: ['c', 553.2, 213.8, 69.1], kind: 'park' },
    'shutter-button': { n: 2, name: 'Shutter button', short: 'Half-press, then press', where: 'On top, on the right, inside the ON/OFF switch.',
      does: 'In S a half-press focuses; in C keep half-pressing. Press fully to take the photo. In M it never waits for focus.', shape: ['c', 662, 155.2, 21.1], kind: 'shutter' },
    'power': { n: 3, name: 'ON/OFF switch', short: 'Round the shutter button', where: 'On top, round the shutter button.',
      does: 'After the camera sleeps or is switched off, press AEL/AFL again and check the ISO mode.', shape: ['c', 662, 155.2, 39], kind: 'power' },
    'control-ring': { n: 4, name: 'Control ring', short: 'Off in your setup', where: 'On the lens, the knurled ring in front of the aperture ring.',
      does: 'Set to OFF because it is easy to knock. With the switch on M it still focuses by hand.', shape: ['r', 210, 42, 526, 78], kind: 'info' },
    'vf-selector': { n: 5, name: 'Viewfinder selector', short: 'Finder and ND filter', where: 'On the front, the lever round Fn2.',
      does: 'Flick it for the optical or electronic finder. Turn and hold it for the ND FILTER, like sunglasses for f/2 in the sun.', shape: ['r', 526, 114, 586, 131], kind: 'info' },
    'focus-stick': { n: 6, name: 'Focus stick', short: 'Moves the focus frame', where: 'On the back, the top one of the four controls beside the screen.',
      does: 'Moves the focus frame. Tilt it, then turn the rear dial to change the frame size.', shape: ['r', 584, 312, 612, 327], kind: 'info' },
    'hot-shoe': { n: 7, name: 'Hot shoe', short: 'Not part of A LIFE', where: 'On top, in the middle.',
      does: 'For a flash or an accessory. Nothing to set here for the street.', shape: ['r', 350, 181, 469, 293], kind: 'info' },
    'drive-delete': { n: 8, name: 'DRIVE/DELETE button', short: 'Not part of A LIFE', where: 'On the back, left of AEL/AFL.',
      does: 'Not part of A LIFE. Leave it for now.', shape: ['r', 405, 297, 439, 308], kind: 'info' }
  };
  var STRIP = [['A', 'aperture'], ['L', 'fn1'], ['I', 'rear-dial'], ['F', 'focus-switch'], ['E', 'exp-dial']];

  // FACTS-based drill questions: where things are and which control does a job.
  var QS = [
    { q: 'Where is the exposure dial?', a: 'exp-dial' },
    { q: 'Where is the aperture ring?', a: 'aperture' },
    { q: 'Which button opens the looks, C1 to C7?', a: 'fn1' },
    { q: 'Where do you change the ISO mode?', a: 'rear-dial' },
    { q: 'Where is the S/C/M focus switch?', a: 'focus-switch' },
    { q: 'Which button focuses with your thumb?', a: 'ael-afl' },
    { q: 'Which dial stays on A?', a: 'shutter-iso-dial' },
    { q: 'Make the photo brighter. Which dial?', a: 'exp-dial' },
    { q: 'More of the street sharp. Which control?', a: 'aperture' },
    { q: 'Dark souk, people still. Where do you pick AUTO2?', a: 'rear-dial' },
    { q: 'Getting dark. Where do you switch from M to S?', a: 'focus-switch' },
    { q: 'Snow comes out grey. Which dial do you turn?', a: 'exp-dial' },
    { q: 'Black and white for a while. Which button?', a: 'fn1' },
    { q: 'Where is the shutter button?', a: 'shutter-button' },
    { q: 'Where do you switch the camera on?', a: 'power' },
    { q: 'The camera woke up on M. Which button do you press again?', a: 'ael-afl' }
  ];
  var ROUND = 8;

  // ------------------------------------------------------------------ helpers
  function h(tag, cls, html) { var e = document.createElement(tag); if (cls) e.className = cls; if (html != null) e.innerHTML = html; return e; }
  function esc(s) { return String(s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); }
  function badge(c) { return c.life ? '<span class="pc-b pc-b-' + c.life + '" aria-label="' + LIFE_NAME[c.life] + '">' + c.life + '</span>' : '<span class="pc-b pc-b-n">' + c.n + '</span>'; }
  function clamp(v, a, b) { return Math.max(a, Math.min(b, v)); }
  function shapeDist(s, x, y) {
    if (s[0] === 'c') return Math.max(0, Math.hypot(x - s[1], y - s[2]) - s[3]);
    return Math.hypot(Math.max(s[1] - x, 0, x - s[3]), Math.max(s[2] - y, 0, y - s[4]));
  }
  function shapeArea(s) { return s[0] === 'c' ? Math.PI * s[3] * s[3] : (s[3] - s[1]) * (s[4] - s[2]); }
  function shapeCentre(s) { return s[0] === 'c' ? [s[1], s[2]] : [(s[1] + s[3]) / 2, (s[2] + s[4]) / 2]; }
  function fmtEV(t) {
    if (t === 'C') return 'C';
    if (t === 0) return '0';
    var s = t > 0 ? '+' : '\u2212', a = Math.abs(t), w = Math.floor(a / 3), r = a % 3;
    return s + (w ? String(w) : '') + (w && r ? ' ' : '') + (r ? r + '/3' : '');
  }
  function zoneSay(ap) {
    if (ap === 'A') return 'A: the camera would pick the aperture. For the street you set it yourself: f/8 by day, f/2 in the dark.';
    if (ap === '16') return 'f/16 is not in your zone table. f/8 is the advice by day; smaller openings lose sharpness.';
    if (ap === '8') return 'f/8 focused at 3 m: sharp from about 1.6 m to 18 m or more.';
    var z = ZONE[ap];
    return 'f/' + ap + ' focused at 3 m: sharp from ' + z[0] + ' m to ' + (z[1] === Infinity ? 'infinity' : z[1] + ' m') + '.';
  }
  function tick() { try { if (navigator.vibrate && (!navigator.userActivation || navigator.userActivation.hasBeenActive)) navigator.vibrate(4); } catch (e) { /* not supported */ } }
  function angleDiff(a, b) { var d = a - b; while (d > 180) d -= 360; while (d < -180) d += 360; return d; }
  // Distance scale like the lens: reciprocal, 1 m at the left, infinity at the right.
  function dpos(d) { return d === Infinity ? 1 : clamp(1 - 1 / d, 0, 1); }

  var DEFS = '<defs>' +
    '<linearGradient id="pcg-plate" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#40444c"/><stop offset=".16" stop-color="#26292e"/><stop offset=".62" stop-color="#191b1f"/><stop offset="1" stop-color="#0d0e10"/></linearGradient>' +
    '<linearGradient id="pcg-lens" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#08090a"/><stop offset=".2" stop-color="#22252a"/><stop offset=".48" stop-color="#3a3e45"/><stop offset=".8" stop-color="#1b1d21"/><stop offset="1" stop-color="#070809"/></linearGradient>' +
    '<radialGradient id="pcg-dial" cx=".36" cy=".3" r=".85"><stop offset="0" stop-color="#43474f"/><stop offset=".5" stop-color="#202328"/><stop offset="1" stop-color="#101114"/></radialGradient>' +
    '<pattern id="pcg-leather" width="7" height="7" patternUnits="userSpaceOnUse"><rect width="7" height="7" fill="#131417"/><circle cx="1.8" cy="1.6" r="1.3" fill="#1c1e22"/><circle cx="5.2" cy="5" r="1.2" fill="#0d0e10"/><circle cx="5.4" cy="1.4" r=".7" fill="#191b1e"/></pattern>' +
    '<filter id="pcg-soft" x="-10%" y="-30%" width="120%" height="160%"><feGaussianBlur stdDeviation="12"/></filter>' +
    '<clipPath id="pcg-apclip"><rect x="207.6" y="93.1" width="320.6" height="24.3"/></clipPath>' +
    '</defs>';
  var SHADOW = '<rect class="pc-shadow" x="76" y="150" width="708" height="180" rx="44" filter="url(#pcg-soft)"/>';
  var VB = [36, -4, 788, 356];

  function camSVG(cls, vb, withHl) {
    var hl = '';
    if (withHl) {
      Object.keys(CTL).forEach(function (k) {
        var s = CTL[k].shape, life = CTL[k].life || 'N';
        ['hl', 'ok', 'no'].forEach(function (kind) {
          var c = 'pc-' + kind + ' pc-hl-' + life;
          hl += s[0] === 'c'
            ? '<circle class="' + c + '" data-for="' + k + '" cx="' + s[1] + '" cy="' + s[2] + '" r="' + (s[3] + 5) + '"/>'
            : '<rect class="' + c + '" data-for="' + k + '" x="' + (s[1] - 5) + '" y="' + (s[2] - 5) + '" width="' + (s[3] - s[1] + 10) + '" height="' + (s[4] - s[2] + 10) + '" rx="8"/>';
        });
      });
      hl = '<g class="pc-hls">' + hl + '</g>';
    }
    return '<svg class="' + cls + '" viewBox="' + vb.join(' ') + '" aria-hidden="true" focusable="false">' + DEFS + (withHl ? SHADOW : '') + '<g class="pc-art">' + ART_TOP + '</g>' + hl + '</svg>';
  }

  // ------------------------------------------------------------------ mount
  function mount(root, opts) {
    opts = opts || {};
    if (!ART_TOP) throw new Error('PocketCamera: art missing');
    var S = { ap: 3, look: 0, iso: 0, focus: 'M', ev: 0, on: true, aflSet: true };
    var mode = opts.mode || 'explore';
    var sel = null;          // selected control key
    var lastSay = 'aperture';
    var drill = null;
    var chal = null;
    var listeners = [];
    var timers = [];

    root.classList.add('pc');
    root.innerHTML =
      (opts.switcher === false ? '' :
        '<div class="pc-modes" role="tablist" aria-label="Camera modes">' +
        '<button role="tab" data-mode="explore">Explore</button><button role="tab" data-mode="drill">Drill</button><button role="tab" data-mode="simulator">Simulator</button></div>') +
      '<div class="pc-sim">' +
        '<div class="pc-screen" role="img" aria-label="Camera screen with the sample scene">' +
          '<div class="pc-scene">' +
            LOOKS.map(function (l, i) { return '<img class="pc-img" data-look="' + i + '" alt="" decoding="async" width="1000" height="667" data-src="' + abs('img/look-' + l.slot.toLowerCase() + '.jpg') + '">'; }).join('') +
            '<img class="pc-img pc-ev0" alt="" decoding="async" width="1000" height="667" data-src="' + abs('img/ev-zero.jpg') + '">' +
            '<img class="pc-img pc-evm" alt="" decoding="async" width="1000" height="667" data-src="' + abs('img/ev-minus.jpg') + '">' +
            '<img class="pc-img pc-evp" alt="" decoding="async" width="1000" height="667" data-src="' + abs('img/ev-plus.jpg') + '">' +
          '</div>' +
          '<div class="pc-osd">' +
            '<div class="pc-osd-top"><span class="pc-osd-look"></span><span class="pc-osd-film"></span><span class="pc-osd-iso"></span><span class="pc-osd-fm"></span></div>' +
            '<div class="pc-osd-bot">' +
              '<div class="pc-osd-row"><span class="pc-osd-f"></span><span class="pc-osd-ss"></span><span class="pc-osd-evtxt"></span></div>' +
              '<div class="pc-evs" aria-hidden="true"><div class="pc-evs-ticks">' + (function () { var s = ''; for (var t = -9; t <= 9; t++) s += '<i class="' + (t % 3 === 0 ? 'pc-big' : '') + '"></i>'; return s; })() + '</div><div class="pc-evs-mark"></div></div>' +
              '<div class="pc-dist" aria-hidden="true"><div class="pc-dist-line"></div><div class="pc-dist-zone"></div>' +
                [1, 2, 3, 5, 10].map(function (d) { return '<i class="pc-man" data-d="' + d + '"></i>'; }).join('') +
                '<div class="pc-dist-focus"></div>' +
                [['1', 1], ['2', 2], ['3', 3], ['5', 5], ['10', 10], ['\u221E', Infinity]].map(function (p) { return '<b class="pc-dist-n" data-d="' + p[1] + '">' + p[0] + '</b>'; }).join('') +
              '</div>' +
            '</div>' +
          '</div>' +
          '<div class="pc-blink"></div><div class="pc-off"><span>OFF</span></div>' +
        '</div>' +
        '<p class="pc-cap" aria-live="polite"></p>' +
      '</div>' +
      '<div class="pc-quiz" aria-live="polite"></div>' +
      '<div class="pc-stage">' + camSVG('pc-cam', VB, true) + '<div class="pc-hits"></div><div class="pc-tag" aria-hidden="true"></div></div>' +
      '<div class="pc-strip" role="group" aria-label="A LIFE: the five things you set"></div>' +
      '<div class="pc-card"></div>' +
      '<div class="pc-say"></div>' +
      '<div class="pc-fb" aria-live="assertive"></div>';

    var $ = function (s) { return root.querySelector(s); };
    var $$ = function (s) { return Array.prototype.slice.call(root.querySelectorAll(s)); };
    var stage = $('.pc-stage'), svg = $('.pc-cam'), tag = $('.pc-tag'), card = $('.pc-card'), strip = $('.pc-strip');
    var say = $('.pc-say'), quiz = $('.pc-quiz'), fb = $('.pc-fb');

    function on(t, ev, fn, o) { t.addEventListener(ev, fn, o); listeners.push([t, ev, fn, o]); }
    function later(fn, ms) { var id = setTimeout(fn, ms); timers.push(id); return id; }

    // transform origins for moving parts (CSSOM is allowed by the CSP)
    function prepArt(scope) {
      scope.querySelectorAll('[data-ctl="exp-dial"] .pc-rot').forEach(function (e) { e.style.transformOrigin = '731.4px 242.2px'; });
      scope.querySelectorAll('[data-ctl="shutter-iso-dial"] .pc-rot').forEach(function (e) { e.style.transformOrigin = '553.2px 213.8px'; });
    }
    prepArt(svg);

    // keyboard-reachable hit buttons, positioned over each control
    var hits = $('.pc-hits');
    Object.keys(CTL).forEach(function (k) {
      var b = h('button', 'pc-hit');
      b.type = 'button'; b.dataset.ctl = k; b.setAttribute('aria-label', CTL[k].name);
      hits.appendChild(b);
    });
    function placeHits() {
      var r = svg.getBoundingClientRect(); if (!r.width) return;
      var sc = r.width / VB[2];
      hits.querySelectorAll('.pc-hit').forEach(function (b) {
        var c = shapeCentre(CTL[b.dataset.ctl].shape);
        b.style.transform = 'translate(' + ((c[0] - VB[0]) * sc - 22) + 'px,' + ((c[1] - VB[1]) * sc - 22) + 'px)';
      });
    }

    // ---------------------------------------------------------------- moving parts
    var EXP_POS = []; for (var t = -9; t <= 9; t++) EXP_POS.push({ v: t, a: -16.4 * t }); EXP_POS.push({ v: 'C', a: -180 });
    function expAngle(v) { for (var i = 0; i < EXP_POS.length; i++) if (EXP_POS[i].v === v) return EXP_POS[i].a; return 0; }
    function apTx(i) { return AP_INDEX - AP_X[i]; }

    function setRot(ctl, deg, snap) {
      $$('[data-ctl="' + ctl + '"] .pc-rot').forEach(function (e) {
        e.classList.toggle('pc-snap', !!snap);
        e.style.transform = 'rotate(' + deg.toFixed(2) + 'deg)';
      });
    }
    function setApTx(tx, snap) {
      $$('.pc-apnums').forEach(function (e) { e.classList.toggle('pc-snap', !!snap); e.style.transform = 'translateX(' + tx.toFixed(2) + 'px)'; });
      var ring = $('.pc-ring-track');
      if (ring) {
        var w = ring.parentNode.clientWidth, step = 64;
        // camera units to ring pixels: one detent on the camera is about 33 units
        var i = (AP_INDEX - tx - AP_X[0]) / ((AP_X[7] - AP_X[0]) / 7);
        ring.classList.toggle('pc-snap', !!snap);
        ring.style.transform = 'translateX(' + (w / 2 - (i + 0.5) * step).toFixed(1) + 'px)';
      }
    }

    // ---------------------------------------------------------------- state setters
    function setAp(i, quiet) { i = clamp(i, 0, AP.length - 1); var ch = i !== S.ap; S.ap = i; setApTx(apTx(i), true); if (ch && !quiet) tick(); lastSay = 'aperture'; refresh(); }
    function setEV(v, quiet) { var ch = v !== S.ev; S.ev = v; setRot('exp-dial', expAngle(v), true); if (ch && !quiet) tick(); lastSay = 'exp-dial'; refresh(); }
    function setLook(i) { S.look = i; lastSay = 'fn1'; refresh(); }
    function setISO(i) { S.iso = i; lastSay = 'rear-dial'; refresh(); }
    function setFocus(m) { if (m !== S.focus) tick(); S.focus = m; lastSay = 'focus-switch'; refresh(); }
    function applyStart(p) {
      S.ap = AP.indexOf(p.a); S.look = p.l; S.iso = p.i; S.focus = p.f; S.ev = p.e;
      setApTx(apTx(S.ap), true); setRot('exp-dial', expAngle(S.ev), true); refresh();
    }

    // ---------------------------------------------------------------- screen (simulator)
    function refreshScreen() {
      if (mode !== 'simulator') return;
      var L = LOOKS[S.look], ap = AP[S.ap], ev = S.ev === 'C' ? 0 : S.ev, iso = ISO[S.iso];
      $$('.pc-img[data-look]').forEach(function (im) { im.classList.toggle('pc-show', +im.dataset.look === S.look); });
      var mag = Math.min(Math.abs(ev) / 3, 1);
      $('.pc-ev0').style.opacity = ev ? '1' : '0';
      $('.pc-evm').style.opacity = ev < 0 ? String(mag) : '0';
      $('.pc-evp').style.opacity = ev > 0 ? String(mag) : '0';
      $('.pc-osd-look').textContent = ev ? 'C2' : L.slot;
      $('.pc-osd-film').textContent = ev ? LOOKS[1].film : L.film;
      $('.pc-osd-iso').textContent = 'ISO ' + iso.name;
      $('.pc-osd-fm').textContent = S.focus;
      $('.pc-osd-f').textContent = ap === 'A' ? 'F A' : 'F' + ap;
      $('.pc-osd-ss').textContent = 'slowest ' + iso.min;
      $('.pc-osd-evtxt').textContent = S.ev === 'C' ? 'C' : (S.ev === 0 ? '\u00B10' : fmtEV(S.ev));
      $('.pc-evs-mark').style.transform = 'translateX(' + ((ev + 9) / 18 * 100).toFixed(2) + '%)';
      // distance indicator: FACTS 10, white line = focus distance (3 m), blue bar = sharp zone
      var z = ZONE[ap], zone = $('.pc-dist-zone');
      if (z) {
        var a = dpos(z[0]), b = dpos(z[1]);
        zone.style.opacity = '1';
        zone.style.transform = 'translateX(' + (a * 100).toFixed(2) + '%) scaleX(' + (b - a).toFixed(4) + ')';
      } else zone.style.opacity = '0';
      $$('.pc-man').forEach(function (m) { var d = +m.dataset.d; m.classList.toggle('pc-in', !!z && d >= z[0] && d <= z[1]); });
      root.classList.toggle('pc-is-off', !S.on);
    }
    // the ten scene images load only when the simulator first opens
    function loadScene() {
      $$('.pc-scene img[data-src]').forEach(function (im) { im.src = im.dataset.src; im.removeAttribute('data-src'); });
    }
    function placeDistMarks() {
      $$('.pc-man').forEach(function (m) { m.style.left = (dpos(+m.dataset.d) * 100) + '%'; });
      $$('.pc-dist-n').forEach(function (m) { var d = m.dataset.d === 'Infinity' ? Infinity : +m.dataset.d; m.style.left = (dpos(d) * 100) + '%'; });
      $('.pc-dist-focus').style.left = (dpos(3) * 100) + '%';
    }

    function sayHTML(k) {
      var L = LOOKS[S.look], iso = ISO[S.iso];
      if (k === 'aperture') return '<p class="pc-say-main">' + badge(CTL.aperture) + esc(zoneSay(AP[S.ap])) + '</p><p class="pc-say-sub">On the screen: the white line is the focus distance, the blue bar is the sharp zone. Figures stand at 1, 2, 3, 5 and 10 m.</p>';
      if (k === 'fn1') return '<p class="pc-say-main">' + badge(CTL.fn1) + '<b>' + L.slot + ' ' + esc(L.name) + '</b> (' + esc(L.film) + '). ' + esc(L.best) + '.</p><p class="pc-say-sub">Recipe author\u2019s start for the exposure dial: ' + esc(L.dial) + '. Yours is in Pick. The scene is one RAW developed in each look on your camera.</p>';
      if (k === 'rear-dial') {
        // walker movement during the slowest shutter of each mode (FACTS 11), bars to scale
        var rows = [1, 0, 2].map(function (i) {
          var m = ISO[i];
          return '<div class="pc-blur-row' + (i === S.iso ? ' pc-on' : '') + '"><b>' + m.name + '</b><span>' + m.min + '</span><span class="pc-blur-bar"><i data-w="' + (m.mm / 11.2).toFixed(3) + '"></i></span><span>' + m.walker + '</span></div>';
        }).join('');
        return '<p class="pc-say-main">' + badge(CTL['rear-dial']) + '<b>' + iso.name + '</b> aims for ' + iso.min + ' or faster. ' + esc(iso.use) + '.</p>' +
          '<div class="pc-blur" aria-label="How far a walker moves while the shutter is open"><p class="pc-blur-h">' + WALKER + 'A walker moves this far while the shutter is open</p>' + rows + '</div>' +
          '<p class="pc-say-sub">A scooter moves ' + iso.scooter + ' in ' + iso.min + '. As light falls the shutter slows to ' + iso.min + ', then ISO rises to 12800, and only then does the shutter go slower.</p>';
      }
      if (k === 'focus-switch' || k === 'ael-afl') return '<p class="pc-say-main">' + badge(CTL['focus-switch']) + esc(FOCUS_SAY[S.focus]) + '</p>';
      if (k === 'exp-dial') {
        var t = S.ev === 'C' ? 'C: not used in this setup. Turn back to 0.' :
          (S.ev === 0 ? '0: the start for most looks. ' + L.slot + ' starts at ' + L.dial + '.' : fmtEV(S.ev) + ': ' + (S.ev > 0 ? 'brighter' : 'darker') + '. One stop doubles or halves the light; the dial moves in thirds.');
        return '<p class="pc-say-main">' + badge(CTL['exp-dial']) + esc(t) + '</p><p class="pc-say-sub">The scene uses the real C2 samples at \u22121, 0 and +1 and blends between them' + (Math.abs(S.ev === 'C' ? 0 : S.ev) > 3 ? '; past \u00B11 it stops changing, the camera keeps going' : '') + '.</p>';
      }
      if (k === 'shutter-button') return '<p class="pc-say-main">' + badge(CTL['shutter-button']) + 'Click. ' + L.slot + ', f/' + AP[S.ap] + ', ' + iso.name + ', ' + S.focus + ', ' + (S.ev === 0 ? '0' : fmtEV(S.ev)) + '.</p>';
      if (k === 'power') return '<p class="pc-say-main">' + badge(CTL.power) + (S.on ? 'On again. Press AEL/AFL again and check the ISO mode.' : 'Off. When you switch on: press AEL/AFL again and check the ISO mode.') + '</p>';
      if (k === 'shutter-iso-dial') return '<p class="pc-say-main">' + badge(CTL['shutter-iso-dial']) + 'Leave it on A. ' + esc(CTL['shutter-iso-dial'].does) + '</p>';
      var c = CTL[k]; return c ? '<p class="pc-say-main">' + badge(c) + esc(c.does) + '</p>' : '';
    }
    // one line under the screen, always in view (the screen block is sticky)
    function capText(k) {
      var L = LOOKS[S.look], iso = ISO[S.iso];
      if (!S.on) return 'Camera off. Switch on, press AEL/AFL again, check the ISO mode.';
      if (k === 'fn1') return L.slot + ' ' + L.name + ': ' + L.best.charAt(0).toLowerCase() + L.best.slice(1) + '.';
      if (k === 'rear-dial') return iso.name + ': slowest ' + iso.min + '. A walker moves ' + iso.walker + ' in that time.';
      if (k === 'focus-switch' || k === 'ael-afl') return { M: 'M: press AEL/AFL once at about 3 m, then just shoot.', C: 'C: follows one moving person. Keep half-pressing.', S: 'S: half-press the shutter to focus in the dark.' }[S.focus];
      if (k === 'exp-dial') return S.ev === 'C' ? 'C: not used in this setup. Turn back to 0.' : S.ev === 0 ? '0: ' + L.slot + ' starts at ' + L.dial + '.' : fmtEV(S.ev) + ': ' + (S.ev > 0 ? 'brighter' : 'darker') + ', shown with the C2 samples.';
      if (k === 'shutter-button') return 'Click. ' + L.slot + ', f/' + AP[S.ap] + ', ' + iso.name + ', ' + S.focus + ', ' + (S.ev === 0 ? '0' : fmtEV(S.ev)) + '.';
      if (k === 'shutter-iso-dial') return 'Leave the shutter speed and ISO dials on A.';
      return zoneSay(AP[S.ap]);
    }
    function refreshSay() {
      if (mode !== 'simulator') return;
      $('.pc-cap').textContent = capText(lastSay);
      if (chal) return renderChallenge();
      say.innerHTML = sayHTML(lastSay) + '<div class="pc-say-act"><button type="button" class="pc-btn" data-act="challenge">Challenge me</button><button type="button" class="pc-btn pc-quiet" data-act="leave">Before leaving</button></div>';
      say.querySelectorAll('.pc-blur-bar i').forEach(function (i) { i.style.transform = 'scaleX(' + i.dataset.w + ')'; });
    }

    // ---------------------------------------------------------------- strip
    function refreshStrip() {
      var vals = { A: 'f/' + AP[S.ap], L: LOOKS[S.look].slot, I: ISO[S.iso].name, F: S.focus, E: S.ev === 0 ? '0' : fmtEV(S.ev) };
      if (AP[S.ap] === 'A') vals.A = 'A';
      if (!strip.firstChild) {
        strip.innerHTML = STRIP.map(function (p) {
          return '<button type="button" class="pc-chip" data-ctl="' + p[1] + '" data-life="' + p[0] + '"><span class="pc-b pc-b-' + p[0] + '">' + p[0] + '</span><span class="pc-chip-v"></span></button>';
        }).join('');
      }
      strip.querySelectorAll('.pc-chip').forEach(function (b) {
        b.querySelector('.pc-chip-v').textContent = vals[b.dataset.life];
        b.setAttribute('aria-label', LIFE_NAME[b.dataset.life] + ': ' + vals[b.dataset.life]);
        b.classList.toggle('pc-sel', b.dataset.ctl === sel || (b.dataset.life === 'F' && sel === 'ael-afl'));
      });
    }

    // ---------------------------------------------------------------- selection, label, highlight
    function highlight(kind, k, onOff) {
      $$('.pc-' + kind + '[data-for="' + k + '"]').forEach(function (e) { e.classList.toggle('pc-on', onOff); });
    }
    function clearMarks() { $$('.pc-hls .pc-on').forEach(function (e) { e.classList.remove('pc-on'); }); }
    function showTag(k) {
      if (!k) { tag.classList.remove('pc-on'); return; }
      var c = CTL[k], r = svg.getBoundingClientRect(), sc = r.width / VB[2];
      var ce = shapeCentre(c.shape), x = (ce[0] - VB[0]) * sc, y = (ce[1] - VB[1]) * sc;
      tag.innerHTML = badge(c) + '<span><b>' + esc(c.name) + '</b><br>' + esc(c.short) + '</span>';
      var tw = tag.offsetWidth || 180, th = tag.offsetHeight || 44;
      var below = y < r.height * 0.45;
      var tx = clamp(x - tw / 2, 4, r.width - tw - 4), ty = below ? y + 22 : y - th - 22;
      if (k === 'aperture' || k === 'control-ring') ty = y + 30;
      tag.style.transform = 'translate(' + tx.toFixed(1) + 'px,' + clamp(ty, -6, r.height - th + 6).toFixed(1) + 'px)';
      tag.classList.add('pc-on');
    }
    function select(k) {
      sel = k; clearMarks();
      if (k) highlight('hl', k, true);
      showTag(k);
      renderCard();
      refreshStrip();
      if (mode === 'simulator' && k && CTL[k].kind !== 'info') { lastSay = k; refreshSay(); }
    }

    // ---------------------------------------------------------------- card and close-ups
    function renderCard() {
      if (mode === 'drill') { card.innerHTML = ''; return; }
      if (!sel) {
        card.innerHTML = '<p class="pc-hint">' + (mode === 'simulator'
          ? 'Tap a letter or a control, then turn it. The screen above answers.'
          : 'Tap any control on the camera, or a letter below, to learn it. Drag dials to turn them.') + '</p>';
        return;
      }
      var c = CTL[sel];
      var body = '<div class="pc-card-head">' + badge(c) + '<div><h3>' + esc(c.name) + '</h3><p class="pc-where">' + esc(c.where) + '</p></div></div>' +
        (mode === 'explore' ? '<p class="pc-does">' + esc(c.does) + '</p>' : '') + '<div class="pc-close"></div>' +
        (c.check && mode === 'explore' ? '<p class="pc-check">' + esc(c.check) + '</p>' : '');
      card.innerHTML = body;
      card.classList.remove('pc-in'); void card.offsetWidth; card.classList.add('pc-in');
      buildClose(c.kind, card.querySelector('.pc-close'));
    }

    var closeState = {};
    function buildClose(kind, box) {
      closeState = {};
      if (kind === 'ring') {
        box.innerHTML = '<div class="pc-ring" role="slider" tabindex="0" aria-label="Aperture ring" aria-valuemin="0" aria-valuemax="7"><div class="pc-ring-knurl"></div><div class="pc-ring-track">' +
          AP.map(function (a, i) { return '<span data-i="' + i + '">' + a + '</span>'; }).join('') + '</div><div class="pc-ring-index"></div></div><p class="pc-val"></p>';
        var ring = box.querySelector('.pc-ring');
        setApTx(apTx(S.ap), false);
        dragX(ring, {
          start: function () { return apTx(S.ap); },
          move: function (tx0, dx) {
            var unit = (AP_X[7] - AP_X[0]) / 7, tx = clamp(tx0 + dx / 64 * unit, apTx(7) - 12, apTx(0) + 12);
            setApTx(tx, false); liveAp(tx);
          },
          end: function () { setAp(S.ap, true); },
          tap: function (e) { var s = e.target.closest('[data-i]'); if (s) setAp(+s.dataset.i); }
        });
        on(ring, 'keydown', function (e) {
          if (e.key === 'ArrowLeft') { setAp(S.ap - 1); e.preventDefault(); }
          if (e.key === 'ArrowRight') { setAp(S.ap + 1); e.preventDefault(); }
        });
      } else if (kind === 'exp' || kind === 'park') {
        var isExp = kind === 'exp';
        var vb = isExp ? [646, 162, 170, 160] : [462, 124, 182, 180];
        box.innerHTML = '<div class="pc-loupe-wrap"><button type="button" class="pc-step" data-d="-1" aria-label="' + (isExp ? 'One third darker' : 'Turn left') + '">\u2212</button>' +
          '<div class="pc-loupe-box" role="slider" tabindex="0" aria-label="' + (isExp ? 'Exposure dial' : 'Shutter speed dial') + '">' + camSVG('pc-loupe', vb, false) + '</div>' +
          '<button type="button" class="pc-step" data-d="1" aria-label="' + (isExp ? 'One third brighter' : 'Turn right') + '">+</button></div><p class="pc-val"></p>';
        var lsvg = box.querySelector('.pc-loupe');
        prepArt(lsvg);
        var key = isExp ? 'exp-dial' : 'shutter-iso-dial';
        setRot(key, isExp ? expAngle(S.ev) : 0, false);
        var cx = isExp ? 731.4 : 553.2, cy = isExp ? 242.2 : 213.8;
        dragDial(box.querySelector('.pc-loupe-box'), function () { var r = lsvg.getBoundingClientRect(); return [r.left + (cx - vb[0]) / vb[2] * r.width, r.top + (cy - vb[1]) / vb[3] * r.height]; }, key);
        box.querySelectorAll('.pc-step').forEach(function (b) {
          on(b, 'click', function () { stepDial(key, +b.dataset.d); });
        });
        on(box.querySelector('.pc-loupe-box'), 'keydown', function (e) {
          if (e.key === 'ArrowLeft' || e.key === 'ArrowDown') { stepDial(key, -1); e.preventDefault(); }
          if (e.key === 'ArrowRight' || e.key === 'ArrowUp') { stepDial(key, 1); e.preventDefault(); }
        });
      } else if (kind === 'fn1') {
        box.innerHTML = '<div class="pc-fnrow"><button type="button" class="pc-press pc-fn1" aria-expanded="false">Fn1</button><p class="pc-fnhint">Press Fn1 to open your looks.</p></div>' +
          '<div class="pc-lcd pc-list" role="listbox" aria-label="SELECT CUSTOM SETTING"><p class="pc-lcd-title">SELECT CUSTOM SETTING</p>' +
          LOOKS.map(function (l, i) { return '<button type="button" role="option" class="pc-row" data-i="' + i + '"><b>' + l.slot + '</b><span>' + esc(l.name) + '</span></button>'; }).join('') + '</div>';
        var fnb = box.querySelector('.pc-fn1'), list = box.querySelector('.pc-list');
        var open = function (v) { list.classList.toggle('pc-open', v); fnb.setAttribute('aria-expanded', String(v)); box.querySelector('.pc-fnhint').textContent = v ? 'Tap a look. It brings back all its settings.' : 'Press Fn1 to open your looks.'; };
        on(fnb, 'click', function () { press(fnb); open(!list.classList.contains('pc-open')); });
        list.querySelectorAll('.pc-row').forEach(function (r) {
          on(r, 'click', function () { setLook(+r.dataset.i); markRows(list, S.look); if (mode !== 'simulator') later(function () { open(false); }, reduced() ? 0 : 220); });
        });
        markRows(list, S.look);
        if (mode === 'simulator') open(true);
      } else if (kind === 'rear') {
        box.innerHTML = '<ol class="pc-steps"><li data-s="1">Press</li><li data-s="2">Turn</li><li data-s="3">Press again</li></ol>' +
          '<div class="pc-lcd pc-list" role="listbox" aria-label="ISO AUTO SETTING"><p class="pc-lcd-title">ISO AUTO SETTING</p>' +
          ISO.map(function (m, i) { return '<button type="button" role="option" class="pc-row" data-i="' + i + '"><b>' + m.name + '</b><span>slowest ' + m.min + '</span></button>'; }).join('') + '</div>' +
          '<div class="pc-wheel" role="button" tabindex="0" aria-label="Rear dial: tap to press, drag to turn"><div class="pc-wheel-ridges"></div><span class="pc-wheel-cap">press \u00B7 turn</span></div>';
        var wl = box.querySelector('.pc-wheel'), rl = box.querySelector('.pc-list'), ridges = box.querySelector('.pc-wheel-ridges');
        closeState.open = false; closeState.hi = S.iso;
        var stepTo = function (n) { box.querySelectorAll('.pc-steps li').forEach(function (li) { li.classList.toggle('pc-now', +li.dataset.s === n); }); };
        var openR = function (v) { closeState.open = v; rl.classList.toggle('pc-open', v); stepTo(v ? 2 : 1); markRows(rl, v ? closeState.hi : S.iso); };
        var pressWheel = function () {
          press(wl);
          if (!closeState.open) { closeState.hi = S.iso; openR(true); }
          else { setISO(closeState.hi); stepTo(3); later(function () { if (!closeState.open) return; openR(false); }, reduced() ? 0 : 450); closeState.open = false; rl.classList.remove('pc-open'); }
        };
        dragX(wl, {
          start: function () { return closeState.hi; },
          move: function (h0, dx) {
            ridges.style.transform = 'translateX(' + (((dx % 24) + 24) % 24 - 24) + 'px)';
            if (!closeState.open) return;
            var n = clamp(h0 + Math.round(dx / 40), 0, 2);
            if (n !== closeState.hi) { closeState.hi = n; markRows(rl, n); tick(); }
          },
          end: function () { if (!closeState.open) say && flash('Press the dial first, then turn it.'); },
          tap: pressWheel
        });
        on(wl, 'keydown', function (e) {
          if (e.key === 'Enter' || e.key === ' ') { pressWheel(); e.preventDefault(); }
          if (closeState.open && (e.key === 'ArrowLeft' || e.key === 'ArrowRight')) { closeState.hi = clamp(closeState.hi + (e.key === 'ArrowRight' ? 1 : -1), 0, 2); markRows(rl, closeState.hi); e.preventDefault(); }
        });
        rl.querySelectorAll('.pc-row').forEach(function (r) { on(r, 'click', function () { closeState.hi = +r.dataset.i; setISO(closeState.hi); markRows(rl, S.iso); stepTo(3); openR(false); stepTo(3); }); });
        stepTo(1); markRows(rl, S.iso);
      } else if (kind === 'switch') {
        box.innerHTML = '<div class="pc-switch" role="radiogroup" aria-label="Focus mode"><div class="pc-sw-track"><div class="pc-sw-knob"></div></div><div class="pc-sw-labels">' +
          FOCUS.map(function (m) { return '<button type="button" role="radio" data-m="' + m + '"><b>' + m + '</b><span>' + { M: 'Manual: AEL/AFL focuses', C: 'Continuous: follows', S: 'Single: half-press' }[m] + '</span></button>'; }).join('') + '</div></div>';
        var knob = box.querySelector('.pc-sw-knob');
        var place = function (snap) { knob.classList.toggle('pc-snap', snap); knob.style.transform = 'translateY(' + (FOCUS.indexOf(S.focus) * 60) + 'px)'; box.querySelectorAll('[data-m]').forEach(function (b) { b.setAttribute('aria-checked', String(b.dataset.m === S.focus)); }); };
        closeState.place = place;
        place(false);
        box.querySelectorAll('[data-m]').forEach(function (b) { on(b, 'click', function () { setFocus(b.dataset.m); place(true); }); });
        dragY(box.querySelector('.pc-sw-track'), function (y0, dy) {
          var p = clamp(FOCUS.indexOf(S.focus) * 60 + dy, 0, 120); knob.classList.remove('pc-snap'); knob.style.transform = 'translateY(' + p + 'px)';
          return p;
        }, function (p) { setFocus(FOCUS[Math.round(p / 60)]); place(true); });
      } else if (kind === 'ael' || kind === 'shutter' || kind === 'power') {
        var lbl = kind === 'ael' ? 'AEL<br>AFL' : kind === 'shutter' ? '' : (S.on ? 'ON' : 'OFF');
        box.innerHTML = '<div class="pc-fnrow"><button type="button" class="pc-press pc-' + kind + '">' + lbl + '</button><p class="pc-fnhint"></p></div>';
        var pb = box.querySelector('.pc-press'), hint = box.querySelector('.pc-fnhint');
        var setHint = function () {
          if (kind === 'ael') hint.textContent = S.focus === 'M' ? (S.aflSet ? 'Focus set. On M it stays put until you press again.' : 'Point at something about 3 m away and press once.') : 'On ' + S.focus + ' you focus with a half-press of the shutter button. AEL/AFL is your M button.';
          if (kind === 'shutter') hint.textContent = mode === 'simulator' ? 'Press to take a photo.' : CTL['shutter-button'].does;
          if (kind === 'power') { hint.textContent = CTL.power.does; pb.textContent = S.on ? 'ON' : 'OFF'; pb.setAttribute('aria-pressed', String(S.on)); }
        };
        setHint();
        on(pb, 'click', function () {
          press(pb);
          if (kind === 'ael') { S.aflSet = true; if (mode === 'simulator') focusPulse(); }
          if (kind === 'shutter') { if (mode === 'simulator') shoot(); }
          if (kind === 'power') { S.on = !S.on; if (!S.on) S.aflSet = false; lastSay = 'power'; refresh(); }
          if (kind !== 'power') { lastSay = kind === 'ael' ? 'ael-afl' : 'shutter-button'; refreshSay(); }
          setHint();
        });
      } else {
        box.innerHTML = '';
      }
      refreshClose();
    }
    function markRows(list, i) { list.querySelectorAll('.pc-row').forEach(function (r) { var on1 = +r.dataset.i === i; r.classList.toggle('pc-sel', on1); r.setAttribute('aria-selected', String(on1)); }); }
    function refreshClose() {
      var v = card.querySelector('.pc-val');
      if (!v || !sel) return;
      if (sel === 'aperture') {
        v.innerHTML = '<b>' + (AP[S.ap] === 'A' ? 'A' : 'f/' + AP[S.ap]) + '</b> ' + esc(zoneSay(AP[S.ap]).replace(/^f\/[0-9.]+ focused at 3 m: /, 'At 3 m: '));
        var r = card.querySelector('.pc-ring'); if (r) r.setAttribute('aria-valuetext', AP[S.ap] === 'A' ? 'A' : 'f/' + AP[S.ap]);
        card.querySelectorAll('.pc-ring-track span').forEach(function (s) { s.classList.toggle('pc-cur', +s.dataset.i === S.ap); });
      } else if (sel === 'exp-dial') {
        v.innerHTML = '<b>' + (S.ev === 0 ? '0' : fmtEV(S.ev)) + '</b> ' + (S.ev === 'C' ? 'Not used in this setup.' : S.ev === 0 ? 'Start here. ' + LOOKS[S.look].slot + ' starts at ' + esc(LOOKS[S.look].dial) + '.' : (S.ev > 0 ? 'Brighter.' : 'Darker.'));
        var lb = card.querySelector('.pc-loupe-box'); if (lb) lb.setAttribute('aria-valuetext', fmtEV(S.ev));
      } else if (sel === 'shutter-iso-dial') {
        v.innerHTML = '<b>A</b> Parked. Try to turn it: it stays on A.';
      }
    }
    function liveAp(tx) {
      var best = 0, bd = 1e9;
      for (var i = 0; i < AP.length; i++) { var d = Math.abs(apTx(i) - tx); if (d < bd) { bd = d; best = i; } }
      if (best !== S.ap) { S.ap = best; tick(); lastSay = 'aperture'; refresh(true); }
    }
    function stepDial(key, d) {
      if (key === 'exp-dial') {
        var idx = -1; for (var i = 0; i < EXP_POS.length; i++) if (EXP_POS[i].v === S.ev) idx = i;
        setEV(EXP_POS[clamp(idx + d, 0, EXP_POS.length - 1)].v);
      } else { setRot(key, d * 8, true); later(function () { setRot(key, 0, true); }, 160); flash('Leave it on A.'); }
    }
    function press(b) { b.classList.remove('pc-pressed'); void b.offsetWidth; b.classList.add('pc-pressed'); }
    function flash(text) {
      var v = card.querySelector('.pc-val') || card.querySelector('.pc-fnhint');
      if (v) { v.textContent = text; v.classList.remove('pc-pop'); void v.offsetWidth; v.classList.add('pc-pop'); }
    }
    function shoot() { var b = $('.pc-blink'); b.classList.remove('pc-go'); void b.offsetWidth; if (!reduced()) b.classList.add('pc-go'); }
    function focusPulse() { var f = $('.pc-dist-focus'); f.classList.remove('pc-go'); void f.offsetWidth; if (!reduced()) f.classList.add('pc-go'); }

    // ---------------------------------------------------------------- gestures
    function dragX(elm, o) {
      // Taps act on 'click' (not pointerup): a press that changes the layout must not
      // let the browser's follow-up click land on whatever moved under the finger.
      var st = null, dragged = false;
      on(elm, 'pointerdown', function (e) { if (e.button > 0) return; dragged = false; st = { x: e.clientX, v: o.start(), moved: false, id: e.pointerId }; try { elm.setPointerCapture(e.pointerId); } catch (x) { /* ignore */ } });
      on(elm, 'pointermove', function (e) {
        if (!st || e.pointerId !== st.id) return;
        var dx = e.clientX - st.x;
        if (!st.moved && Math.abs(dx) < 6) return;
        st.moved = true; o.move(st.v, dx);
      });
      var up = function () { if (!st) return; var s = st; st = null; if (s.moved) { dragged = true; o.end(); } };
      on(elm, 'pointerup', up); on(elm, 'pointercancel', up);
      on(elm, 'click', function (e) { if (dragged) { dragged = false; return; } if (o.tap) o.tap(e); });
    }
    function dragY(elm, move, end) {
      var st = null;
      on(elm, 'pointerdown', function (e) { st = { y: e.clientY, p: 0, id: e.pointerId }; try { elm.setPointerCapture(e.pointerId); } catch (x) { /* ignore */ } });
      on(elm, 'pointermove', function (e) { if (!st || e.pointerId !== st.id) return; var dy = e.clientY - st.y; if (Math.abs(dy) < 4 && !st.m) return; st.m = true; st.p = move(0, dy); });
      var up = function () { if (!st) return; var s = st; st = null; if (s.m) end(s.p); };
      on(elm, 'pointerup', up); on(elm, 'pointercancel', up);
    }
    // rotate a dial by dragging around its centre (centreFn returns screen coordinates)
    function dialDragger(key) {
      var d = null;
      return {
        begin: function (x, y, c) { d = { c: c, last: Math.atan2(y - c[1], x - c[0]) * 180 / Math.PI, rot: key === 'exp-dial' ? expAngle(S.ev) : 0, moved: false, travel: 0 }; },
        move: function (x, y) {
          if (!d) return;
          var a = Math.atan2(y - d.c[1], x - d.c[0]) * 180 / Math.PI, da = angleDiff(a, d.last);
          d.last = a; d.travel += Math.abs(da);
          if (!d.moved && d.travel < 4) return;
          d.moved = true;
          if (key === 'exp-dial') {
            d.rot = clamp(d.rot + da, -188, 156);
            setRot(key, d.rot, false);
            var best = EXP_POS[0], bd = 1e9;
            EXP_POS.forEach(function (p) { var dd = Math.abs(p.a - d.rot); if (dd < bd) { bd = dd; best = p; } });
            if (best.v !== S.ev) { S.ev = best.v; tick(); lastSay = 'exp-dial'; refresh(true); }
          } else {
            d.rot += da; setRot(key, clamp(d.rot * 0.35, -9, 9), false);
          }
        },
        end: function () {
          if (!d) return false;
          var moved = d.moved; d = null;
          if (key === 'exp-dial') setRot(key, expAngle(S.ev), true);
          else if (moved) { setRot(key, 0, true); flash('Leave it on A.'); }
          return moved;
        }
      };
    }
    function dragDial(elm, centreFn, key) {
      var dd = dialDragger(key), id = null;
      on(elm, 'pointerdown', function (e) { id = e.pointerId; dd.begin(e.clientX, e.clientY, centreFn()); try { elm.setPointerCapture(e.pointerId); } catch (x) { /* ignore */ } });
      on(elm, 'pointermove', function (e) { if (e.pointerId === id) dd.move(e.clientX, e.clientY); });
      var up = function () { id = null; dd.end(); };
      on(elm, 'pointerup', up); on(elm, 'pointercancel', up);
    }

    // stage: nearest control, tap to select or answer, drag dials and the ring in place
    function toArt(x, y) {
      var r = svg.getBoundingClientRect(), sc = r.width / VB[2];
      return [VB[0] + (x - r.left) / sc, VB[1] + (y - r.top) / sc, sc];
    }
    function nearest(x, y, maxPx) {
      var p = toArt(x, y), best = null, bd = 1e9, ba = 1e12;
      Object.keys(CTL).forEach(function (k) {
        var s = CTL[k].shape, d = shapeDist(s, p[0], p[1]), a = shapeArea(s);
        if (d < bd - 0.01 || (Math.abs(d - bd) <= 0.01 && a < ba)) { best = k; bd = d; ba = a; }
      });
      return bd * p[2] <= maxPx ? best : null;
    }
    var sd = null;
    on(stage, 'pointerdown', function (e) {
      if (e.button > 0) return;
      var k = nearest(e.clientX, e.clientY, 26);
      sd = { k: k, x: e.clientX, y: e.clientY, id: e.pointerId, moved: false, drag: null };
      if (mode !== 'drill' && k && S.on !== null) {
        if (k === 'exp-dial' || k === 'shutter-iso-dial') {
          var s = CTL[k].shape, r = svg.getBoundingClientRect(), sc = r.width / VB[2];
          sd.drag = dialDragger(k); sd.drag.begin(e.clientX, e.clientY, [r.left + (s[1] - VB[0]) * sc, r.top + (s[2] - VB[1]) * sc]);
        } else if (k === 'aperture') sd.ap0 = apTx(S.ap);
      }
      try { stage.setPointerCapture(e.pointerId); } catch (x) { /* ignore */ }
    });
    on(stage, 'pointermove', function (e) {
      if (!sd || e.pointerId !== sd.id) return;
      var dx = e.clientX - sd.x, dy = e.clientY - sd.y;
      if (!sd.moved && Math.hypot(dx, dy) < 6) return;
      if (!sd.moved) { sd.moved = true; if (sd.k && (sd.drag || sd.ap0 != null) && sel !== sd.k) select(sd.k); }
      if (sd.drag) sd.drag.move(e.clientX, e.clientY);
      else if (sd.ap0 != null) { var sc = toArt(0, 0)[2], tx = clamp(sd.ap0 + dx / sc, apTx(7) - 12, apTx(0) + 12); setApTx(tx, false); liveAp(tx); }
    });
    var stageUp = function (e) {
      if (!sd) return; var s = sd; sd = null;
      if (s.drag) s.drag.end();
      if (s.ap0 != null && s.moved) setAp(S.ap, true);
      // act on the click that follows, so a layout change cannot redirect that click
      pendingTap = (s.moved || e.type !== 'pointerup') ? null : { k: s.k };
    };
    var pendingTap = null;
    on(stage, 'pointerup', stageUp); on(stage, 'pointercancel', stageUp);
    on(stage, 'click', function (e) {
      if (e.target.closest('.pc-hit') || !pendingTap) return;
      var k = pendingTap.k; pendingTap = null;
      if (mode === 'drill') return answer(k);
      if (k) select(k === sel && CTL[k].kind === 'info' ? null : k);
    });
    on(hits, 'click', function (e) {
      var b = e.target.closest('.pc-hit'); if (!b) return;
      if (mode === 'drill') answer(b.dataset.ctl); else select(b.dataset.ctl);
    });
    on(strip, 'click', function (e) { var b = e.target.closest('.pc-chip'); if (b) select(b.dataset.ctl); });
    on(say, 'click', function (e) {
      var b = e.target.closest('[data-act]'); if (!b) return;
      var a = b.dataset.act;
      if (a === 'challenge') newChallenge();
      if (a === 'leave') { applyStart(LEAVING); lastSay = 'aperture'; say.innerHTML = ''; refresh(); flashSay('Before leaving: f/8, C1, AUTO1, switch on M, exposure dial 0, battery full.'); }
      if (a === 'check') checkChallenge();
      if (a === 'skip') { chal = null; refresh(); }
      if (a === 'next') newChallenge();
    });
    function flashSay(t) { var p = h('p', 'pc-say-note', esc(t)); say.insertBefore(p, say.firstChild); }

    // ---------------------------------------------------------------- simulator challenges
    function newChallenge() {
      var pool = STARTS.filter(function (p) { return !chal || p.id !== chal.p.id; });
      chal = { p: pool[Math.floor(Math.random() * pool.length)], res: null };
      renderChallenge();
    }
    function renderChallenge() {
      var p = chal.p;
      if (!chal.res) {
        say.innerHTML = '<p class="pc-say-main"><b>Challenge:</b> set the camera for <b>' + esc(p.name) + '</b>. Use the letters below, then check.</p>' +
          '<div class="pc-say-act"><button type="button" class="pc-btn pc-go" data-act="check">Check</button><button type="button" class="pc-btn pc-quiet" data-act="skip">Stop</button></div>';
        strip.querySelectorAll('.pc-chip').forEach(function (b) { b.classList.remove('pc-right', 'pc-wrong'); });
        return;
      }
      var r = chal.res;
      say.innerHTML = '<p class="pc-say-main"><b>' + r.score + ' of 5</b> for ' + esc(p.name) + '. ' + (r.score === 5 ? 'Spot on.' : 'Fix: ' + esc(r.fix.join('; ')) + '.') + '</p>' +
        (p.note ? '<p class="pc-say-sub">' + esc(p.note) + ' For black and white, C4 works in any row.</p>' : '<p class="pc-say-sub">For black and white, C4 works in any row.</p>') +
        '<div class="pc-say-act"><button type="button" class="pc-btn pc-go" data-act="next">Another</button><button type="button" class="pc-btn pc-quiet" data-act="skip">Stop</button></div>';
    }
    function checkChallenge() {
      var p = chal.p, okL = (p.okL || [p.l]).concat([3]), okE = p.okE || [p.e];
      var eOk = p.id === 'night' && S.look === 5 ? (S.ev === -1 || S.ev === -2) : okE.indexOf(S.ev) >= 0;
      var res = { A: AP[S.ap] === p.a || (p.id === 'one' && AP[S.ap] === '2'), L: okL.indexOf(S.look) >= 0, I: S.iso === p.i, F: S.focus === p.f, E: eOk };
      var fix = [];
      if (!res.A) fix.push('A f/' + p.a); if (!res.L) fix.push('L ' + LOOKS[p.l].slot); if (!res.I) fix.push('I ' + ISO[p.i].name);
      if (!res.F) fix.push('F ' + p.f); if (!res.E) fix.push('E ' + (p.e === 0 ? '0' : fmtEV(p.e)));
      var score = ['A', 'L', 'I', 'F', 'E'].filter(function (k) { return res[k]; }).length;
      chal.res = { score: score, fix: fix };
      strip.querySelectorAll('.pc-chip').forEach(function (b) { var ok = res[b.dataset.life]; b.classList.toggle('pc-right', ok); b.classList.toggle('pc-wrong', !ok); });
      renderChallenge();
      if (typeof opts.onAnswer === 'function') opts.onAnswer({ mode: 'simulator', challenge: p.id, correct: score === 5, score: score });
    }

    // ---------------------------------------------------------------- drill
    function newRound() {
      var pool = QS.slice(), qs = [];
      while (qs.length < ROUND && pool.length) {
        var i = Math.floor(Math.random() * pool.length), q = pool.splice(i, 1)[0];
        if (qs.length && qs[qs.length - 1].a === q.a) { pool.push(q); if (pool.length === 1) qs.push(pool.pop()); continue; }
        qs.push(q);
      }
      drill = { qs: qs, n: 0, score: 0, locked: false, streak: 0 };
      showQ();
    }
    function best() { try { return +localStorage.getItem('pocket-camera-drill-best') || 0; } catch (e) { return 0; } }
    function showQ() {
      clearMarks(); showTag(null); fb.innerHTML = ''; fb.className = 'pc-fb';
      if (drill.n >= drill.qs.length) {
        var b = best(); if (drill.score > b) { try { localStorage.setItem('pocket-camera-drill-best', String(drill.score)); } catch (e) { /* private mode */ } }
        quiz.innerHTML = '<p class="pc-q-head"><span>Round done</span><span>Best ' + Math.max(b, drill.score) + ' of ' + ROUND + '</span></p><p class="pc-q">' + drill.score + ' of ' + ROUND + '. ' +
          (drill.score === ROUND ? 'You know where everything is.' : drill.score >= 6 ? 'Nearly there.' : 'Another round, with the camera in your hand.') + '</p>';
        fb.innerHTML = '<button type="button" class="pc-btn pc-go pc-wide" data-act="again">Another round</button>';
        return;
      }
      var q = drill.qs[drill.n];
      quiz.innerHTML = '<p class="pc-q-head"><span>' + (drill.n + 1) + ' of ' + drill.qs.length + '</span><span>Score ' + drill.score + '</span></p>' +
        '<div class="pc-dots">' + drill.qs.map(function (x, i) { return '<i class="' + (i < drill.n ? (x.ok ? 'pc-ok' : 'pc-no') : i === drill.n ? 'pc-now' : '') + '"></i>'; }).join('') + '</div>' +
        '<p class="pc-q">' + esc(q.q) + '</p><p class="pc-q-sub">Tap it on the camera.</p>';
      drill.locked = false;
    }
    function answer(k) {
      if (!drill || drill.locked || drill.n >= drill.qs.length) return;
      if (!k) { fb.textContent = 'Tap a control on the camera.'; return; }
      var q = drill.qs[drill.n], ok = k === q.a, c = CTL[q.a];
      drill.locked = true; q.ok = ok;
      if (ok) { drill.score++; drill.streak++; highlight('ok', k, true); }
      else { drill.streak = 0; highlight('no', k, true); highlight('ok', q.a, true); }
      // no floating label in the drill: it would cover the highlights; the feedback names both controls
      fb.className = 'pc-fb ' + (ok ? 'pc-good' : 'pc-bad');
      fb.innerHTML = '<p>' + badge(c) + (ok ? '<b>Yes.</b> ' + esc(c.name) + ': ' + esc(c.where.charAt(0).toLowerCase() + c.where.slice(1))
        : '<b>Not quite.</b> That is the ' + esc(CTL[k].name) + '. The ' + esc(c.name) + ' is ' + esc(c.where.charAt(0).toLowerCase() + c.where.slice(1))) + '</p>' +
        (ok ? '' : '<button type="button" class="pc-btn pc-go pc-wide" data-act="next">Next</button>');
      fb.scrollIntoView({ block: 'nearest', behavior: reduced() ? 'auto' : 'smooth' }); // on a small phone it opens under the tab bar
      if (typeof opts.onAnswer === 'function') opts.onAnswer({ mode: 'drill', question: q.q, target: q.a, picked: k, correct: ok });
      if (ok) later(function () { drill.n++; showQ(); }, reduced() ? 1100 : 900);
    }
    on(fb, 'click', function (e) {
      var b = e.target.closest('[data-act]'); if (!b) return;
      if (b.dataset.act === 'next') { drill.n++; showQ(); }
      if (b.dataset.act === 'again') newRound();
    });

    // ---------------------------------------------------------------- refresh, modes
    function refresh(live) {
      refreshStrip(); refreshScreen();
      if (!live || mode === 'simulator') refreshSay();
      refreshClose();
      if (closeState.place && sel === 'focus-switch') closeState.place(true);
    }
    function setMode(m) {
      if (['explore', 'drill', 'simulator'].indexOf(m) < 0) m = 'explore';
      mode = m; root.dataset.mode = m; chal = null;
      $$('.pc-modes [data-mode]').forEach(function (b) { b.setAttribute('aria-selected', String(b.dataset.mode === m)); b.tabIndex = b.dataset.mode === m ? 0 : -1; });
      clearMarks(); showTag(null); fb.innerHTML = ''; quiz.innerHTML = ''; say.innerHTML = '';
      strip.querySelectorAll('.pc-chip').forEach(function (b) { b.classList.remove('pc-right', 'pc-wrong'); });
      sel = null;
      if (m === 'drill') { renderCard(); newRound(); }
      else { if (m === 'simulator') { loadScene(); placeDistMarks(); } select(m === 'simulator' ? 'fn1' : null); }
      refresh();
      placeHits();
    }
    on(root, 'click', function (e) { var b = e.target.closest('.pc-modes [data-mode]'); if (b) setMode(b.dataset.mode); });
    on(root, 'keydown', function (e) {
      var b = e.target.closest && e.target.closest('.pc-modes [data-mode]'); if (!b) return;
      var all = $$('.pc-modes [data-mode]'), i = all.indexOf(b);
      if (e.key === 'ArrowRight' || e.key === 'ArrowLeft') { var n = all[(i + (e.key === 'ArrowRight' ? 1 : 2)) % 3]; n.focus(); setMode(n.dataset.mode); e.preventDefault(); }
    });
    var ro = window.ResizeObserver ? new ResizeObserver(function () { placeHits(); if (sel) showTag(sel); }) : null;
    if (ro) ro.observe(stage); else on(window, 'resize', placeHits);

    setApTx(apTx(S.ap), false); setRot('exp-dial', expAngle(S.ev), false);
    setMode(mode);

    return {
      setMode: setMode,
      getState: function () { return { aperture: AP[S.ap], look: LOOKS[S.look].slot, iso: ISO[S.iso].name, focus: S.focus, exposure: fmtEV(S.ev), mode: mode }; },
      destroy: function () {
        listeners.forEach(function (l) { l[0].removeEventListener(l[1], l[2], l[3]); });
        timers.forEach(clearTimeout); if (ro) ro.disconnect();
        root.innerHTML = ''; root.classList.remove('pc'); delete root.dataset.mode;
      }
    };
  }

  window.PocketCamera = { mount: mount, version: VERSION };
})();
