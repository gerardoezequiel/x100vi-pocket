/*
 * X100VI Pocket widget: cameraBody. The back, front and side of the X100VI; tap a control,
 * see what it does and what the camera's screen shows.
 *
 *   PocketWidgets.cameraBody.mount(el, {
 *     view: 'back' | 'front' | 'side',          first view (default 'back')
 *     views: ['back', 'front', 'side'],          views offered in the switcher (default all three)
 *     control: 'q',                              control selected at start
 *     goal: { controls: ['q', 'menu-ok'] },      tap all of these to finish (any order)
 *     prompt: 'Tap Q, then MENU/OK.',            shown above the camera
 *     onDone: fn                                 called once with { correct: true }
 *   }) -> { destroy() }
 *
 * Settings and roles: FACTS.md sections 2, 3 (with the 19:25 correction), 7, 8; manual pages 02, 07, 09.
 * Drawings: art/camera/cam-back.svg, cam-front.svg, cam-side.svg (original, regenerated into this file
 * by /tmp/x100vi-cam-work/gen_body.py). CSP-safe: no style attributes, CSSOM only.
 */
(function () {
  'use strict';
  var here = document.currentScript && document.currentScript.src;
  var BASE = new URL('.', here || location.href).href;
  var mq = window.matchMedia ? window.matchMedia('(prefers-reduced-motion: reduce)') : null;
  function reduced() { return !!(mq && mq.matches); }
  function esc(s) { return String(s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); }

  /* GEN:BEGIN */
  var VIEWS = {"back": {"vb": [34.1, 66.0, 788.0, 445.6], "art": "<circle class=\"w-cameraBody-out\" cx=\"60.7\" cy=\"179\" r=\"16\" /> <circle class=\"w-cameraBody-pale\" cx=\"60.7\" cy=\"179\" r=\"7\" /> <circle class=\"w-cameraBody-out\" cx=\"795.4\" cy=\"178.4\" r=\"16\" /> <circle class=\"w-cameraBody-pale\" cx=\"795.4\" cy=\"178.4\" r=\"7\" /> <rect class=\"w-cameraBody-out\" x=\"785.2\" y=\"310.9\" width=\"9\" height=\"62.7\" rx=\"3.2\" /> <g data-ctl=\"shutter-iso-dial\"><rect class=\"w-cameraBody-tint\" x=\"538.8\" y=\"100.3\" width=\"75.5\" height=\"14.1\" rx=\"1.3\" /><rect class=\"w-cameraBody-tint\" x=\"503.6\" y=\"78.6\" width=\"117.1\" height=\"25\" rx=\"5.1\" /><path class=\"w-cameraBody-knurl\" d=\"M504.9,89.8L510.6,81.1M504.9,93L510.6,101.6M504.9,98.4L516.4,81.1M504.9,84.3L516.4,101.6M508.5,101.6L522.2,81.1M508.5,81.1L522.2,101.6M514.3,101.6L527.9,81.1M514.3,81.1L527.9,101.6M520,101.6L533.7,81.1M520,81.1L533.7,101.6M525.8,101.6L539.4,81.1M525.8,81.1L539.4,101.6M531.5,101.6L545.2,81.1M531.5,81.1L545.2,101.6M537.3,101.6L551,81.1M537.3,81.1L551,101.6M543.1,101.6L556.7,81.1M543.1,81.1L556.7,101.6M548.8,101.6L562.5,81.1M548.8,81.1L562.5,101.6M554.6,101.6L568.2,81.1M554.6,81.1L568.2,101.6M560.3,101.6L574,81.1M560.3,81.1L574,101.6M566.1,101.6L579.8,81.1M566.1,81.1L579.8,101.6M571.9,101.6L585.5,81.1M571.9,81.1L585.5,101.6M577.6,101.6L591.3,81.1M577.6,81.1L591.3,101.6M583.4,101.6L597,81.1M583.4,81.1L597,101.6M589.1,101.6L602.8,81.1M589.1,81.1L602.8,101.6M594.9,101.6L608.6,81.1M594.9,81.1L608.6,101.6M600.7,101.6L614.3,81.1M600.7,81.1L614.3,101.6M606.4,101.6L619.4,82.1M606.4,81.1L619.4,100.6M612.2,101.6L619.4,90.7M612.2,81.1L619.4,92M617.9,101.6L619.4,99.4M617.9,81.1L619.4,83.4\" /></g> <g data-ctl=\"shutter-button\"><rect class=\"w-cameraBody-tint\" x=\"640.6\" y=\"81.1\" width=\"40.3\" height=\"10.2\" rx=\"3.2\" /></g> <g data-ctl=\"power\"><rect class=\"w-cameraBody-tint\" x=\"622.6\" y=\"88.2\" width=\"67.8\" height=\"26.2\" rx=\"3.8\" /></g> <g data-ctl=\"exp-dial\"><rect class=\"w-cameraBody-tint\" x=\"692.4\" y=\"108\" width=\"83.2\" height=\"6.4\" rx=\"0\" /><rect class=\"w-cameraBody-tint\" x=\"682.2\" y=\"90.1\" width=\"103.7\" height=\"19.8\" rx=\"5.1\" /><path class=\"w-cameraBody-knurl\" d=\"M683.4,101.3L689.2,92.6M683.4,99.4L689.2,108M684.7,108L695,92.6M684.7,92.6L695,108M690.5,108L700.7,92.6M690.5,92.6L700.7,108M696.2,108L706.5,92.6M696.2,92.6L706.5,108M702,108L712.2,92.6M702,92.6L712.2,108M707.8,108L718,92.6M707.8,92.6L718,108M713.5,108L723.8,92.6M713.5,92.6L723.8,108M719.3,108L729.5,92.6M719.3,92.6L729.5,108M725,108L735.3,92.6M725,92.6L735.3,108M730.8,108L741,92.6M730.8,92.6L741,108M736.6,108L746.8,92.6M736.6,92.6L746.8,108M742.3,108L752.6,92.6M742.3,92.6L752.6,108M748.1,108L758.3,92.6M748.1,92.6L758.3,108M753.8,108L764.1,92.6M753.8,92.6L764.1,108M759.6,108L769.8,92.6M759.6,92.6L769.8,108M765.4,108L775.6,92.6M765.4,92.6L775.6,108M771.1,108L781.4,92.6M771.1,92.6L781.4,108M776.9,108L784.6,96.5M776.9,92.6L784.6,104.2M782.6,108L784.6,105.1M782.6,92.6L784.6,95.5\" /></g> <path class=\"w-cameraBody-out\" d=\"M69,83.7 Q69,78.6 74.2,78.6 L495.9,78.6 C510,78.6 512.6,85.6 519.6,95.2 C527.9,106.7 532.4,111.8 543.3,111.8 L783.9,111.8 Q789,111.8 789,117 L790.3,493.3 Q790.3,500.3 782.6,500.3 L76.1,500.3 Q69,500.3 69,493.3 Z\" /> <path class=\"w-cameraBody-skin\" d=\"M69,199.5 L93.4,199.5 L93.4,486.2 L69,486.2 Z\" /> <path class=\"w-cameraBody-skin\" d=\"M561.2,189.9 L790.3,189.9 L790.3,486.2 L561.2,486.2 Z\" /> <path class=\"w-cameraBody-det\" d=\"M69,486.9 L790.3,486.9\" /> <g data-ctl=\"hot-shoe\"><path class=\"w-cameraBody-tint\" d=\"M348.7,76 L348.7,101 L469,101 L469,76 L453.7,76 L453.7,85 L461.4,85 L461.4,92.6 L356.4,92.6 L356.4,85 L364.1,85 L364.1,76 Z\" /></g> <path class=\"w-cameraBody-skin\" d=\"M93.4,189.9 L93.4,99.7 Q93.4,84.3 108.7,84.3 L276.4,84.3 Q291.8,84.3 291.8,99.7 L291.8,189.9 Z\" /> <g data-ctl=\"diopter\"><rect class=\"w-cameraBody-tint\" x=\"97.2\" y=\"96.5\" width=\"14.1\" height=\"75.5\" rx=\"3.2\" /><path class=\"w-cameraBody-det\" d=\"M98.5,102.9 L110,102.9\" /><path class=\"w-cameraBody-det\" d=\"M98.5,108.6 L110,108.6\" /><path class=\"w-cameraBody-det\" d=\"M98.5,114.4 L110,114.4\" /><path class=\"w-cameraBody-det\" d=\"M98.5,120.2 L110,120.2\" /><path class=\"w-cameraBody-det\" d=\"M98.5,125.9 L110,125.9\" /><path class=\"w-cameraBody-det\" d=\"M98.5,131.7 L110,131.7\" /><path class=\"w-cameraBody-det\" d=\"M98.5,137.4 L110,137.4\" /><path class=\"w-cameraBody-det\" d=\"M98.5,143.2 L110,143.2\" /><path class=\"w-cameraBody-det\" d=\"M98.5,149 L110,149\" /><path class=\"w-cameraBody-det\" d=\"M98.5,154.7 L110,154.7\" /><path class=\"w-cameraBody-det\" d=\"M98.5,160.5 L110,160.5\" /><path class=\"w-cameraBody-det\" d=\"M98.5,166.2 L110,166.2\" /></g> <g data-ctl=\"viewfinder\"><path class=\"w-cameraBody-tint\" d=\"M165.7,193.1 C135.6,182.9 128.6,157.3 128.6,138.7 C128.6,106.1 155.4,79.8 188.1,79.8 C220.7,79.8 247.6,106.1 247.6,138.7 C247.6,157.3 240.6,182.9 210.5,193.1 Z\" /><circle class=\"w-cameraBody-det\" cx=\"188.1\" cy=\"139.4\" r=\"45.4\" /><path class=\"w-cameraBody-pale\" d=\"M167,113.1 L209.2,113.1 C217.5,119.5 222,129.8 222,140 C222,150.9 217.5,160.5 209.2,166.9 L167,166.9 C158.6,160.5 154.2,150.9 154.2,140 C154.2,129.8 158.6,119.5 167,113.1 Z\" /></g> <g data-ctl=\"eye-sensor\"><rect class=\"w-cameraBody-tint\" x=\"263\" y=\"113.8\" width=\"23\" height=\"55\" rx=\"5.1\" /></g> <g data-ctl=\"lcd\"><rect class=\"w-cameraBody-tint\" x=\"100.4\" y=\"189.9\" width=\"460.8\" height=\"296.3\" rx=\"5.1\" /><rect class=\"w-cameraBody-det\" x=\"117\" y=\"198.2\" width=\"424.3\" height=\"281.6\" rx=\"3.2\" /><rect class=\"w-cameraBody-det\" x=\"135\" y=\"219.4\" width=\"359\" height=\"241.3\" rx=\"0\" /></g> <path class=\"w-cameraBody-out\" d=\"M100.4,392.8 L87.6,392.8 Q73.5,394.7 73.5,411.4 L73.5,449.8 Q73.5,466.4 87.6,467.7 L100.4,467.7 Z\" /> <g data-ctl=\"drive-delete\"><circle class=\"w-cameraBody-tint\" cx=\"421.4\" cy=\"146.7\" r=\"14.7\" /></g> <text class=\"w-cameraBody-engraving w-cameraBody-end\" x=\"399.3\" y=\"145\" font-size=\"12.2\">DRIVE</text> <text class=\"w-cameraBody-engraving w-cameraBody-end\" x=\"399.3\" y=\"157.1\" font-size=\"12.2\">DELETE</text> <g data-ctl=\"ael-afl\"><circle class=\"w-cameraBody-tint\" cx=\"529.2\" cy=\"147\" r=\"14.7\" /></g> <text class=\"w-cameraBody-engraving w-cameraBody-end\" x=\"508.1\" y=\"145\" font-size=\"12.2\">AEL</text> <text class=\"w-cameraBody-engraving w-cameraBody-end\" x=\"508.1\" y=\"157.1\" font-size=\"12.2\">AFL</text> <g data-ctl=\"rear-dial\"><rect class=\"w-cameraBody-tint\" x=\"614.3\" y=\"136.8\" width=\"69.8\" height=\"21.8\" rx=\"2.6\" /><path class=\"w-cameraBody-knurl\" d=\"M618.8,147.4L624.6,138.7M618.8,148L624.6,156.6M618.8,156L630.3,138.7M618.8,139.4L630.3,156.6M624.1,156.6L636.1,138.7M624.1,138.7L636.1,156.6M629.9,156.6L641.8,138.7M629.9,138.7L641.8,156.6M635.7,156.6L647.6,138.7M635.7,138.7L647.6,156.6M641.4,156.6L653.4,138.7M641.4,138.7L653.4,156.6M647.2,156.6L659.1,138.7M647.2,138.7L659.1,156.6M652.9,156.6L664.9,138.7M652.9,138.7L664.9,156.6M658.7,156.6L670.6,138.7M658.7,138.7L670.6,156.6M664.5,156.6L676.4,138.7M664.5,138.7L676.4,156.6M670.2,156.6L679.6,142.6M670.2,138.7L679.6,152.8M676,156.6L679.6,151.2M676,138.7L679.6,144.2\" /></g> <g data-ctl=\"indicator-lamp\"><circle class=\"w-cameraBody-tint\" cx=\"748.1\" cy=\"152.2\" r=\"5.8\" /></g> <g data-ctl=\"q\"><circle class=\"w-cameraBody-pale\" cx=\"769.2\" cy=\"219.4\" r=\"16\" /><circle class=\"w-cameraBody-tint\" cx=\"769.2\" cy=\"219.4\" r=\"11.5\" /><text class=\"w-cameraBody-engraving\" x=\"769.2\" y=\"223.9\" font-size=\"12.8\">Q</text></g> <g data-ctl=\"focus-stick\"><circle class=\"w-cameraBody-pale\" cx=\"601.5\" cy=\"245\" r=\"24.3\" /><circle class=\"w-cameraBody-tint\" cx=\"601.5\" cy=\"245\" r=\"19.8\" /><circle class=\"w-cameraBody-det\" cx=\"601.5\" cy=\"245\" r=\"12.2\" /></g> <g data-ctl=\"menu-ok\"><circle class=\"w-cameraBody-pale\" cx=\"601.5\" cy=\"316.6\" r=\"21.1\" /><circle class=\"w-cameraBody-tint\" cx=\"601.5\" cy=\"316.6\" r=\"17.3\" /><text class=\"w-cameraBody-engraving\" x=\"601.5\" y=\"317.5\" font-size=\"9.6\">MENU</text><text class=\"w-cameraBody-engraving\" x=\"601.5\" y=\"327.7\" font-size=\"9.6\">OK</text></g> <g data-ctl=\"play\"><circle class=\"w-cameraBody-pale\" cx=\"601.5\" cy=\"380\" r=\"21.1\" /><circle class=\"w-cameraBody-tint\" cx=\"601.5\" cy=\"380\" r=\"17.3\" /><text class=\"w-cameraBody-engraving\" x=\"601.5\" y=\"383.5\" font-size=\"9.9\">PLAY</text></g> <g data-ctl=\"disp-back\"><rect class=\"w-cameraBody-pale\" x=\"579.8\" y=\"421\" width=\"62.1\" height=\"44.2\" rx=\"21.8\" /><circle class=\"w-cameraBody-tint\" cx=\"601.5\" cy=\"442.7\" r=\"17.3\" /><text class=\"w-cameraBody-engraving\" x=\"601.5\" y=\"441.6\" font-size=\"9.6\">DISP</text><text class=\"w-cameraBody-engraving\" x=\"601.5\" y=\"451.9\" font-size=\"9.6\">BACK</text></g> <path class=\"w-cameraBody-det\" d=\"M626.5,437.6 L635.4,446.6 L631,451 L631,433.8 L635.4,438.2 L626.5,447.2\" /> ", "shapes": {"shutter-iso-dial": [503.6, 78.6, 620.7, 114.4], "shutter-button": [640.6, 81.1, 680.9, 91.3], "power": [622.6, 88.2, 690.4, 114.4], "exp-dial": [682.2, 90.1, 785.9, 114.4], "hot-shoe": [348.7, 76.0, 469.0, 101.0], "diopter": [97.2, 96.5, 111.3, 172.0], "viewfinder": [128.6, 79.8, 247.6, 193.1], "eye-sensor": [263.0, 113.8, 286.0, 168.8], "lcd": [100.4, 189.9, 561.2, 486.2], "drive-delete": [406.7, 132.0, 436.1, 161.4], "ael-afl": [514.5, 132.3, 543.9, 161.7], "rear-dial": [614.3, 136.8, 684.1, 158.6], "indicator-lamp": [742.3, 146.4, 753.9, 158.0], "q": [753.2, 203.4, 785.2, 235.4], "focus-stick": [577.2, 220.7, 625.8, 269.3], "menu-ok": [580.4, 295.5, 622.6, 337.7], "play": [580.4, 358.9, 622.6, 401.1], "disp-back": [579.8, 421.0, 641.9, 465.2]}}, "front": {"vb": [36.0, 65.4, 787.4, 439.2], "art": "<circle class=\"w-cameraBody-out\" cx=\"62.6\" cy=\"175.8\" r=\"16\" /> <circle class=\"w-cameraBody-pale\" cx=\"62.6\" cy=\"175.8\" r=\"7\" /> <circle class=\"w-cameraBody-out\" cx=\"796.7\" cy=\"175.8\" r=\"16\" /> <circle class=\"w-cameraBody-pale\" cx=\"796.7\" cy=\"175.8\" r=\"7\" /> <g data-ctl=\"exp-dial\"><rect class=\"w-cameraBody-tint\" x=\"80.6\" y=\"88.8\" width=\"105\" height=\"20.5\" rx=\"5.1\" /><path class=\"w-cameraBody-knurl\" d=\"M81.8,100L87.6,91.4M81.8,98.1L87.6,106.7M83.1,106.7L93.4,91.4M83.1,91.4L93.4,106.7M88.9,106.7L99.1,91.4M88.9,91.4L99.1,106.7M94.6,106.7L104.9,91.4M94.6,91.4L104.9,106.7M100.4,106.7L110.6,91.4M100.4,91.4L110.6,106.7M106.2,106.7L116.4,91.4M106.2,91.4L116.4,106.7M111.9,106.7L122.2,91.4M111.9,91.4L122.2,106.7M117.7,106.7L127.9,91.4M117.7,91.4L127.9,106.7M123.4,106.7L133.7,91.4M123.4,91.4L133.7,106.7M129.2,106.7L139.4,91.4M129.2,91.4L139.4,106.7M135,106.7L145.2,91.4M135,91.4L145.2,106.7M140.7,106.7L151,91.4M140.7,91.4L151,106.7M146.5,106.7L156.7,91.4M146.5,91.4L156.7,106.7M152.2,106.7L162.5,91.4M152.2,91.4L162.5,106.7M158,106.7L168.2,91.4M158,91.4L168.2,106.7M163.8,106.7L174,91.4M163.8,91.4L174,106.7M169.5,106.7L179.8,91.4M169.5,91.4L179.8,106.7M175.3,106.7L184.2,93.3M175.3,91.4L184.2,104.8M181,106.7L184.2,101.9M181,91.4L184.2,96.2\" /><rect class=\"w-cameraBody-tint\" x=\"89.5\" y=\"108\" width=\"87\" height=\"5.1\" rx=\"0\" /></g> <g data-ctl=\"shutter-button\"><rect class=\"w-cameraBody-tint\" x=\"175.3\" y=\"78.6\" width=\"41\" height=\"10.2\" rx=\"3.2\" /></g> <g data-ctl=\"power\"><rect class=\"w-cameraBody-tint\" x=\"158\" y=\"85\" width=\"76.8\" height=\"28.2\" rx=\"3.8\" /><path class=\"w-cameraBody-tint\" d=\"M164.4,92.6 L191.9,90.7 Q198.3,90.7 198.3,95.2 L198.3,106.7 L164.4,106.7 Z\" /><path class=\"w-cameraBody-knurl\" d=\"M165.7,101.6L170.8,93.9M165.7,97.8L170.8,105.4M168.2,105.4L175.9,93.9M168.2,93.9L175.9,105.4M173.4,105.4L181,93.9M173.4,93.9L181,105.4M178.5,105.4L186.2,93.9M178.5,93.9L186.2,105.4M183.6,105.4L190.6,94.9M183.6,93.9L190.6,104.5M188.7,105.4L190.6,102.6M188.7,93.9L190.6,96.8\" /></g> <g data-ctl=\"shutter-iso-dial\"><rect class=\"w-cameraBody-tint\" x=\"246.3\" y=\"100.3\" width=\"86.4\" height=\"12.8\" rx=\"1.3\" /><rect class=\"w-cameraBody-tint\" x=\"239.3\" y=\"76.6\" width=\"131.8\" height=\"25.6\" rx=\"5.1\" /><path class=\"w-cameraBody-knurl\" d=\"M240.6,87.8L246.3,79.2M240.6,91.7L246.3,100.3M240.6,96.5L252.1,79.2M240.6,83L252.1,100.3M243.8,100.3L257.8,79.2M243.8,79.2L257.8,100.3M249.5,100.3L263.6,79.2M249.5,79.2L263.6,100.3M255.3,100.3L269.4,79.2M255.3,79.2L269.4,100.3M261,100.3L275.1,79.2M261,79.2L275.1,100.3M266.8,100.3L280.9,79.2M266.8,79.2L280.9,100.3M272.6,100.3L286.6,79.2M272.6,79.2L286.6,100.3M278.3,100.3L292.4,79.2M278.3,79.2L292.4,100.3M284.1,100.3L298.2,79.2M284.1,79.2L298.2,100.3M289.8,100.3L303.9,79.2M289.8,79.2L303.9,100.3M295.6,100.3L309.7,79.2M295.6,79.2L309.7,100.3M301.4,100.3L315.4,79.2M301.4,79.2L315.4,100.3M307.1,100.3L321.2,79.2M307.1,79.2L321.2,100.3M312.9,100.3L327,79.2M312.9,79.2L327,100.3M318.6,100.3L332.7,79.2M318.6,79.2L332.7,100.3M324.4,100.3L338.5,79.2M324.4,79.2L338.5,100.3M330.2,100.3L344.2,79.2M330.2,79.2L344.2,100.3M335.9,100.3L350,79.2M335.9,79.2L350,100.3M341.7,100.3L355.8,79.2M341.7,79.2L355.8,100.3M347.4,100.3L361.5,79.2M347.4,79.2L361.5,100.3M353.2,100.3L367.3,79.2M353.2,79.2L367.3,100.3M359,100.3L369.8,84M359,79.2L369.8,95.5M364.7,100.3L369.8,92.6M364.7,79.2L369.8,86.9\" /></g> <path class=\"w-cameraBody-out\" d=\"M73.5,115 Q73.5,110.6 78,110.6 L314.8,110.6 C339.1,110.6 336.6,76 359.6,76 L782,76 Q785.8,76 785.8,79.8 L786.5,486.2 Q786.5,493.3 778.8,493.3 L81.2,493.3 Q73.5,493.3 73.5,486.2 Z\" /> <path class=\"w-cameraBody-skin\" d=\"M73.5,196.3 L786.2,196.3 L786.5,479.2 L73.5,479.2 Z\" /> <path class=\"w-cameraBody-det\" d=\"M220.7,196.3 L220.7,479.2\" /> <path class=\"w-cameraBody-det\" d=\"M73.5,479.2 L786.5,479.2\" /> <rect class=\"w-cameraBody-out\" x=\"156.7\" y=\"144.5\" width=\"78.1\" height=\"20.5\" rx=\"3.8\" /> <rect class=\"w-cameraBody-pale\" x=\"160.6\" y=\"147.7\" width=\"70.4\" height=\"14.7\" rx=\"1.9\" /> <path class=\"w-cameraBody-knurl\" d=\"M161.2,156L166.3,148.3M161.2,154.1L166.3,161.8M162.5,161.8L171.4,148.3M162.5,148.3L171.4,161.8M167.6,161.8L176.6,148.3M167.6,148.3L176.6,161.8M172.7,161.8L181.7,148.3M172.7,148.3L181.7,161.8M177.8,161.8L186.8,148.3M177.8,148.3L186.8,161.8M183,161.8L191.9,148.3M183,148.3L191.9,161.8M188.1,161.8L197,148.3M188.1,148.3L197,161.8M193.2,161.8L202.2,148.3M193.2,148.3L202.2,161.8M198.3,161.8L207.3,148.3M198.3,148.3L207.3,161.8M203.4,161.8L212.4,148.3M203.4,148.3L212.4,161.8M208.6,161.8L217.5,148.3M208.6,148.3L217.5,161.8M213.7,161.8L222.6,148.3M213.7,148.3L222.6,161.8M218.8,161.8L227.8,148.3M218.8,148.3L227.8,161.8M223.9,161.8L230.3,152.2M223.9,148.3L230.3,157.9M229,161.8L230.3,159.8M229,148.3L230.3,150.2\" /> <g data-ctl=\"vf-selector\"><rect class=\"w-cameraBody-tint\" x=\"293.7\" y=\"111.8\" width=\"17.3\" height=\"25.6\" rx=\"2.6\" /><path class=\"w-cameraBody-det\" d=\"M299.4,113.1 L299.4,124.6\" /><path class=\"w-cameraBody-det\" d=\"M305.2,113.1 L305.2,124.6\" /><circle class=\"w-cameraBody-tint\" cx=\"302\" cy=\"159.2\" r=\"31.4\" /></g> <g data-ctl=\"fn2\"><circle class=\"w-cameraBody-tint\" cx=\"302\" cy=\"159.2\" r=\"24.3\" /></g> <g data-ctl=\"af-lamp\"><circle class=\"w-cameraBody-tint\" cx=\"375.6\" cy=\"115.7\" r=\"12.8\" /></g> <g data-ctl=\"flash\"><rect class=\"w-cameraBody-tint\" x=\"411.4\" y=\"102.9\" width=\"93.4\" height=\"24.3\" rx=\"3.2\" /><rect class=\"w-cameraBody-det\" x=\"420.4\" y=\"106.1\" width=\"75.5\" height=\"17.9\" rx=\"1.3\" /><path class=\"w-cameraBody-knurl\" d=\"M426.8,106.7 L426.8,123.4\" /><path class=\"w-cameraBody-knurl\" d=\"M433.2,106.7 L433.2,123.4\" /><path class=\"w-cameraBody-knurl\" d=\"M439.6,106.7 L439.6,123.4\" /><path class=\"w-cameraBody-knurl\" d=\"M446,106.7 L446,123.4\" /><path class=\"w-cameraBody-knurl\" d=\"M452.4,106.7 L452.4,123.4\" /><path class=\"w-cameraBody-knurl\" d=\"M458.8,106.7 L458.8,123.4\" /><path class=\"w-cameraBody-knurl\" d=\"M465.2,106.7 L465.2,123.4\" /><path class=\"w-cameraBody-knurl\" d=\"M471.6,106.7 L471.6,123.4\" /><path class=\"w-cameraBody-knurl\" d=\"M478,106.7 L478,123.4\" /><path class=\"w-cameraBody-knurl\" d=\"M484.4,106.7 L484.4,123.4\" /><path class=\"w-cameraBody-knurl\" d=\"M490.8,106.7 L490.8,123.4\" /></g> <circle class=\"w-cameraBody-pale\" cx=\"559.3\" cy=\"115.7\" r=\"5.8\" /> <g data-ctl=\"viewfinder\"><rect class=\"w-cameraBody-tint\" x=\"600.2\" y=\"90.1\" width=\"126.1\" height=\"93.4\" rx=\"9\" /><rect class=\"w-cameraBody-det\" x=\"617.5\" y=\"103.5\" width=\"97.9\" height=\"69.1\" rx=\"3.8\" /><rect class=\"w-cameraBody-pale\" x=\"627.1\" y=\"110.6\" width=\"74.2\" height=\"53.1\" rx=\"1.3\" /><circle class=\"w-cameraBody-det\" cx=\"664.2\" cy=\"137.4\" r=\"19.2\" /></g> <g data-ctl=\"focus-switch\"><path class=\"w-cameraBody-tint\" d=\"M775.6,281.4 L786.5,281.4 L786.5,297.4 L791,301.3 L791,369.1 L786.5,373 L786.5,387 L775.6,387 Z\" /><path class=\"w-cameraBody-det\" d=\"M787.1,306.4 L791,306.4\" /><path class=\"w-cameraBody-det\" d=\"M787.1,311.5 L791,311.5\" /><path class=\"w-cameraBody-det\" d=\"M787.1,316.6 L791,316.6\" /><path class=\"w-cameraBody-det\" d=\"M787.1,321.8 L791,321.8\" /><path class=\"w-cameraBody-det\" d=\"M787.1,326.9 L791,326.9\" /><path class=\"w-cameraBody-det\" d=\"M787.1,332 L791,332\" /><path class=\"w-cameraBody-det\" d=\"M787.1,337.1 L791,337.1\" /><path class=\"w-cameraBody-det\" d=\"M787.1,342.2 L791,342.2\" /><path class=\"w-cameraBody-det\" d=\"M787.1,347.4 L791,347.4\" /><path class=\"w-cameraBody-det\" d=\"M787.1,352.5 L791,352.5\" /><path class=\"w-cameraBody-det\" d=\"M787.1,357.6 L791,357.6\" /><path class=\"w-cameraBody-det\" d=\"M787.1,362.7 L791,362.7\" /></g> <g data-ctl=\"aperture\"><g transform=\"rotate(-12.2 491.4 325.0)\"><path class=\"w-cameraBody-tint\" d=\"M339.1,285.9 L327.6,287.2 L318,292.3 L318,375.5 L327.6,380.6 L341.7,383.2 Z\" /><path class=\"w-cameraBody-tint\" d=\"M643.8,285.9 L655.3,287.2 L666.2,292.3 L666.2,375.5 L655.3,380.6 L641.2,383.2 Z\" /></g><circle class=\"w-cameraBody-tint\" cx=\"491.4\" cy=\"325\" r=\"164.5\" /></g> <g data-ctl=\"control-ring\"><circle class=\"w-cameraBody-tint\" cx=\"491.4\" cy=\"325\" r=\"160\" /><path class=\"w-cameraBody-knurl\" d=\"M645.7,325L651.4,325M645.6,330.3L651.3,330.5M645.3,335.7L651.1,336.1M644.8,341.1L650.6,341.7M644.2,346.4L649.9,347.2M643.3,351.7L649,352.7M642.3,357L647.9,358.2M641.1,362.3L646.7,363.7M639.7,367.5L645.2,369.1M638.1,372.6L643.6,374.4M636.4,377.7L641.8,379.7M634.4,382.7L639.8,384.9M632.3,387.7L637.6,390M630.1,392.6L635.2,395.1M627.6,397.4L632.7,400.1M625,402.1L630,405M622.2,406.7L627.1,409.7M619.3,411.2L624.1,414.4M616.2,415.6L620.9,419M613,419.9L617.5,423.5M609.6,424.1L614,427.8M606.1,428.2L610.3,432M602.4,432.1L606.5,436.1M598.6,435.9L602.6,440.1M594.6,439.6L598.5,443.9M590.6,443.1L594.3,447.5M586.4,446.5L589.9,451M582.1,449.7L585.5,454.4M577.7,452.8L580.9,457.6M573.2,455.8L576.2,460.6M568.6,458.5L571.4,463.5M563.9,461.1L566.6,466.2M559.1,463.6L561.6,468.8M554.2,465.9L556.5,471.1M549.2,468L551.4,473.3M544.2,469.9L546.2,475.3M539.1,471.7L540.9,477.1M534,473.2L535.5,478.8M528.8,474.6L530.1,480.2M523.5,475.8L524.7,481.5M518.2,476.9L519.2,482.5M512.9,477.7L513.7,483.4M507.6,478.4L508.2,484.1M502.2,478.8L502.6,484.6M496.8,479.1L497,484.9M491.4,479.2L491.4,485M486.1,479.1L485.9,484.9M480.7,478.8L480.3,484.6M475.3,478.4L474.7,484.1M470,477.7L469.2,483.4M464.7,476.9L463.7,482.5M459.4,475.8L458.2,481.5M454.1,474.6L452.7,480.2M448.9,473.2L447.3,478.8M443.8,471.7L442,477.1M438.7,469.9L436.7,475.3M433.7,468L431.5,473.3M428.7,465.9L426.4,471.1M423.8,463.6L421.3,468.8M419,461.1L416.3,466.2M414.3,458.5L411.4,463.5M409.7,455.8L406.7,460.6M405.2,452.8L402,457.6M400.8,449.7L397.4,454.4M396.5,446.5L392.9,451M392.3,443.1L388.6,447.5M388.2,439.6L384.4,443.9M384.3,435.9L380.3,440.1M380.5,432.1L376.3,436.1M376.8,428.2L372.5,432M373.3,424.1L368.9,427.8M369.9,419.9L365.4,423.5M366.7,415.6L362,419M363.6,411.2L358.8,414.4M360.6,406.7L355.8,409.7M357.9,402.1L352.9,405M355.3,397.4L350.2,400.1M352.8,392.6L347.6,395.1M350.5,387.7L345.3,390M348.4,382.7L343.1,384.9M346.5,377.7L341.1,379.7M344.7,372.6L339.3,374.4M343.2,367.5L337.6,369.1M341.8,362.3L336.2,363.7M340.6,357L334.9,358.2M339.5,351.7L333.9,352.7M338.7,346.4L333,347.2M338,341.1L332.3,341.7M337.6,335.7L331.8,336.1M337.3,330.3L331.5,330.5M337.2,325L331.4,325M337.3,319.6L331.5,319.4M337.6,314.2L331.8,313.8M338,308.8L332.3,308.2M338.7,303.5L333,302.7M339.5,298.2L333.9,297.2M340.6,292.9L334.9,291.7M341.8,287.6L336.2,286.3M343.2,282.4L337.6,280.9M344.7,277.3L339.3,275.5M346.5,272.2L341.1,270.2M348.4,267.2L343.1,265M350.5,262.2L345.3,259.9M352.8,257.3L347.6,254.8M355.3,252.5L350.2,249.8M357.9,247.8L352.9,245M360.6,243.2L355.8,240.2M363.6,238.7L358.8,235.5M366.7,234.3L362,230.9M369.9,230L365.4,226.5M373.3,225.8L368.9,222.1M376.8,221.8L372.5,217.9M380.5,217.8L376.3,213.8M384.3,214L380.3,209.9M388.2,210.3L384.4,206.1M392.3,206.8L388.6,202.4M396.5,203.4L392.9,198.9M400.8,200.2L397.4,195.5M405.2,197.1L402,192.3M409.7,194.2L406.7,189.3M414.3,191.4L411.4,186.4M419,188.8L416.3,183.7M423.8,186.3L421.3,181.2M428.7,184.1L426.4,178.8M433.7,182L431.5,176.6M438.7,180L436.7,174.6M443.8,178.3L442,172.8M448.9,176.7L447.3,171.2M454.1,175.3L452.7,169.7M459.4,174.1L458.2,168.5M464.7,173.1L463.7,167.4M470,172.2L469.2,166.5M475.3,171.6L474.7,165.8M480.7,171.1L480.3,165.3M486.1,170.8L485.9,165.1M491.4,170.7L491.4,165M496.8,170.8L497,165.1M502.2,171.1L502.6,165.3M507.6,171.6L508.2,165.8M512.9,172.2L513.7,166.5M518.2,173.1L519.2,167.4M523.5,174.1L524.7,168.5M528.8,175.3L530.1,169.7M534,176.7L535.5,171.2M539.1,178.3L540.9,172.8M544.2,180L546.2,174.6M549.2,182L551.4,176.6M554.2,184.1L556.5,178.8M559.1,186.3L561.6,181.2M563.9,188.8L566.6,183.7M568.6,191.4L571.4,186.4M573.2,194.2L576.2,189.3M577.7,197.1L580.9,192.3M582.1,200.2L585.5,195.5M586.4,203.4L589.9,198.9M590.6,206.8L594.3,202.4M594.6,210.3L598.5,206.1M598.6,214L602.6,209.9M602.4,217.8L606.5,213.8M606.1,221.8L610.3,217.9M609.6,225.8L614,222.1M613,230L617.5,226.5M616.2,234.3L620.9,230.9M619.3,238.7L624.1,235.5M622.2,243.2L627.1,240.2M625,247.8L630,245M627.6,252.5L632.7,249.8M630.1,257.3L635.2,254.8M632.3,262.2L637.6,259.9M634.4,267.2L639.8,265M636.4,272.2L641.8,270.2M638.1,277.3L643.6,275.5M639.7,282.4L645.2,280.9M641.1,287.6L646.7,286.3M642.3,292.9L647.9,291.7M643.3,298.2L649,297.2M644.2,303.5L649.9,302.7M644.8,308.8L650.6,308.2M645.3,314.2L651.1,313.8M645.6,319.6L651.3,319.4\" /></g> <circle class=\"w-cameraBody-out\" cx=\"491.4\" cy=\"325\" r=\"153.6\" /> <circle class=\"w-cameraBody-det\" cx=\"491.4\" cy=\"325\" r=\"137.6\" /> <circle class=\"w-cameraBody-out\" cx=\"491.4\" cy=\"325\" r=\"126.1\" /> <circle class=\"w-cameraBody-det\" cx=\"491.4\" cy=\"325\" r=\"103.7\" /> <circle class=\"w-cameraBody-det\" cx=\"491.4\" cy=\"325\" r=\"88.3\" /> <circle class=\"w-cameraBody-det\" cx=\"491.4\" cy=\"325\" r=\"79.4\" /> <circle class=\"w-cameraBody-det\" cx=\"491.4\" cy=\"325\" r=\"70.4\" /> <circle class=\"w-cameraBody-det\" cx=\"491.4\" cy=\"325\" r=\"61.4\" /> <circle class=\"w-cameraBody-pale\" cx=\"491.4\" cy=\"325\" r=\"53.8\" /> <circle class=\"w-cameraBody-pale\" cx=\"491.4\" cy=\"325\" r=\"33.9\" /> ", "shapes": {"exp-dial": [80.6, 88.8, 185.6, 113.1], "shutter-button": [175.3, 78.6, 216.3, 88.8], "power": [158.0, 85.0, 234.8, 113.2], "shutter-iso-dial": [239.3, 76.6, 371.1, 113.1], "vf-selector": [270.6, 111.8, 333.4, 190.6], "fn2": [277.7, 134.9, 326.3, 183.5], "af-lamp": [362.8, 102.9, 388.4, 128.5], "flash": [411.4, 102.9, 504.8, 127.2], "viewfinder": [600.2, 90.1, 726.3, 183.5], "focus-switch": [775.6, 281.4, 791.0, 387.0], "aperture": [318.0, 160.5, 666.2, 489.5], "control-ring": [331.4, 165.0, 651.4, 485.0]}}, "side": {"vb": [33.2, 24.0, 343.0, 424.3], "art": "<rect class=\"w-cameraBody-out\" x=\"142.1\" y=\"49.3\" width=\"24.8\" height=\"21.4\" rx=\"2\" /> <g data-ctl=\"vf-selector\"><rect class=\"w-cameraBody-tint\" x=\"141.1\" y=\"71.7\" width=\"25.8\" height=\"44.9\" rx=\"1.4\" /><rect class=\"w-cameraBody-det\" x=\"148.6\" y=\"73.1\" width=\"8.5\" height=\"18\" rx=\"1\" /></g> <rect class=\"w-cameraBody-out\" x=\"133.9\" y=\"106.1\" width=\"12.6\" height=\"14.6\" rx=\"1.4\" /> <path class=\"w-cameraBody-knurl\" d=\"M134.3,111.9L137.7,106.8M134.3,111.5L137.7,116.6M134.5,116.6L141.1,106.8M134.5,106.8L141.1,116.6M137.9,116.6L144.5,106.8M137.9,106.8L144.5,116.6M141.3,116.6L146.2,109.3M141.3,106.8L146.2,114.1M144.7,116.6L146.2,114.4M144.7,106.8L146.2,109\" /> <path class=\"w-cameraBody-out\" d=\"M46.2,131.6 Q46.6,130.2 55.4,125.8 L77.5,124.8 L77.5,411.1 L55.4,410 Q46.6,404.9 46.2,403.6 C43.5,348.5 43.5,185.3 46.2,131.6 Z\" /> <path class=\"w-cameraBody-det\" d=\"M55.4,125.8 L55.4,410\" /> <path class=\"w-cameraBody-det\" d=\"M67.6,125.5 L67.6,410.7\" /> <path class=\"w-cameraBody-out\" d=\"M109.5,121 L124.8,119 L124.8,417.5 L109.5,415.5 Z\" /> <path class=\"w-cameraBody-out\" d=\"M148.9,117 L161.8,115.9 L161.8,420.6 L148.9,419.2 Z\" /> <g data-ctl=\"control-ring\"><path class=\"w-cameraBody-tint\" d=\"M78.2,124.8 L81.2,121.7 L109.5,119.7 L109.5,417.2 L81.2,414.8 L78.2,411.7 Z\" /><path class=\"w-cameraBody-knurl\" d=\"M78.9,143.4L87,125.5M78.9,393.1L87,411.1M78.9,161.4L95.2,125.5M78.9,375.2L95.2,411.1M78.9,179.3L103.3,125.5M78.9,357.2L103.3,411.1M78.9,197.3L109.1,130.7M78.9,339.3L109.1,405.8M78.9,215.2L109.1,148.6M78.9,321.3L109.1,387.9M78.9,233.2L109.1,166.6M78.9,303.3L109.1,369.9M78.9,251.1L109.1,184.6M78.9,285.4L109.1,352M78.9,269.1L109.1,202.5M78.9,267.4L109.1,334M78.9,287L109.1,220.5M78.9,249.5L109.1,316.1M78.9,305L109.1,238.4M78.9,231.5L109.1,298.1M78.9,322.9L109.1,256.4M78.9,213.6L109.1,280.2M78.9,340.9L109.1,274.3M78.9,195.6L109.1,262.2M78.9,358.8L109.1,292.3M78.9,177.7L109.1,244.3M78.9,376.8L109.1,310.2M78.9,159.7L109.1,226.3M78.9,394.7L109.1,328.2M78.9,141.8L109.1,208.4M79.6,411.1L109.1,346.1M79.6,125.5L109.1,190.4M87.8,411.1L109.1,364.1M87.8,125.5L109.1,172.4M95.9,411.1L109.1,382M95.9,125.5L109.1,154.5M104.1,411.1L109.1,400M104.1,125.5L109.1,136.5\" /></g> <g data-ctl=\"aperture\"><path class=\"w-cameraBody-tint\" d=\"M124.8,118.3 L148.9,116.6 L148.9,419.6 L124.8,418.2 Z\" /><text class=\"w-cameraBody-engraving\" x=\"137\" y=\"149.8\" font-size=\"10.2\" transform=\"rotate(-90 137 146.2)\">A</text><text class=\"w-cameraBody-engraving\" x=\"137\" y=\"133.4\" font-size=\"10.2\" transform=\"rotate(-90 137 129.8)\">16</text><path class=\"w-cameraBody-tint\" d=\"M116.9,208.7 Q116.9,202.6 122,200.9 L126.1,199.2 L141.8,199.2 Q144.1,199.2 144.1,202.6 L144.1,294.4 L135,290.3 L121.4,290.3 Q116.9,290.3 116.9,285.9 Z\" /><path class=\"w-cameraBody-det\" d=\"M135.3,208.7 L135.3,289.9\" /><path class=\"w-cameraBody-knurl\" d=\"M117.6,221.6L123.4,210M117.6,277L123.4,288.6M117.6,233.2L129.2,210M117.6,265.5L129.2,288.6M117.6,244.7L134.6,210.7M117.6,253.9L134.6,287.9M117.6,256.3L134.6,222.3M117.6,242.3L134.6,276.3M117.6,267.8L134.6,233.8M117.6,230.8L134.6,264.8M117.6,279.4L134.6,245.4M117.6,219.2L134.6,253.2M118.8,288.6L134.6,257M118.8,210L134.6,241.7M124.6,288.6L134.6,268.5M124.6,210L134.6,230.1M130.4,288.6L134.6,280.1M130.4,210L134.6,218.5\" /></g> <g data-ctl=\"viewfinder\"><path class=\"w-cameraBody-tint\" d=\"M306.3,40.8 L333.5,42.5 Q337.6,42.5 341,41.5 L349.8,38.4 Q353.6,37.4 357.3,39.1 L363.4,41.8 Q365.8,43.2 365.8,47.6 L365.8,139.4 Q365.5,144.2 361.7,143.5 L352.2,141.4 L338.3,141.4 L330.1,151.3 Z\" /><path class=\"w-cameraBody-det\" d=\"M341,41.8 Q352.6,48.6 352.6,59.5 L352.6,141.1\" /></g> <path class=\"w-cameraBody-out\" d=\"M333.5,146.2 L339,146.2 L339,430.1 L333.5,430.1 Z\" /> <path class=\"w-cameraBody-out\" d=\"M162.5,34 L307,34 Q309.7,34 310.4,37.4 L311.4,45.2 L334.5,150.6 L339,150.6 L339,432.8 Q339,437.6 333.5,437.6 L164.9,437.6 Q160.1,437.6 160.1,432.8 L160.1,36.4 Q160.1,34 162.5,34 Z\" /> <g data-ctl=\"diopter\"><path class=\"w-cameraBody-tint\" d=\"M314.1,51.3 C330.1,56.1 342,73.1 342,91.8 C342,106.1 337.6,116.6 332.8,124.8 Z\" /><path class=\"w-cameraBody-det\" d=\"M327.3,57.8 L324.4,62.1\" /><path class=\"w-cameraBody-det\" d=\"M331.8,62.5 L328.1,66.2\" /><path class=\"w-cameraBody-det\" d=\"M335.6,68.2 L331.2,71.2\" /><path class=\"w-cameraBody-det\" d=\"M338.5,74.8 L333.6,77\" /><path class=\"w-cameraBody-det\" d=\"M340.5,82.1 L335.2,83.3\" /><path class=\"w-cameraBody-det\" d=\"M341.3,89.7 L335.9,90\" /><path class=\"w-cameraBody-det\" d=\"M341,97.4 L335.7,96.7\" /><path class=\"w-cameraBody-det\" d=\"M339.7,104.9 L334.6,103.2\" /><path class=\"w-cameraBody-det\" d=\"M337.3,111.9 L332.6,109.3\" /><path class=\"w-cameraBody-det\" d=\"M334,118.1 L329.9,114.8\" /><path class=\"w-cameraBody-det\" d=\"M329.8,123.4 L326.5,119.4\" /></g> <path class=\"w-cameraBody-skin\" d=\"M160.1,150.6 L334.5,150.6 L334.5,423.6 L160.1,423.6 Z\" /> <g data-ctl=\"lcd\"><rect class=\"w-cameraBody-tint\" x=\"333.2\" y=\"150.6\" width=\"5.8\" height=\"273\" rx=\"1\" /></g> <path class=\"w-cameraBody-det\" d=\"M160.1,423.6 L339,423.6\" /> <path class=\"w-cameraBody-out\" d=\"M197.2,150.3 L197.2,119 Q197.2,112.5 203.6,112.5 L209.4,112.5 Q215.9,112.5 215.9,119 L215.9,150.3 Z\" /> <rect class=\"w-cameraBody-det\" x=\"201.6\" y=\"122.4\" width=\"9.9\" height=\"22.1\" rx=\"3.1\" /> <path class=\"w-cameraBody-out\" d=\"M333.2,333.2 Q311.4,335.6 311.4,355.3 L311.4,385.9 Q312.1,404.6 333.2,406.3 Z\" /> <path class=\"w-cameraBody-det\" d=\"M231.5,150.6 L231.5,226.1 Q231.5,231.2 224.7,231.2 L179.8,231.2 Q171.3,231.2 171.3,239.7 L171.3,327.4 Q171.3,335.9 179.8,335.9 L224.7,335.9 Q231.5,335.9 231.5,341.7 L231.5,423.6\" /> <g data-ctl=\"focus-switch\"><rect class=\"w-cameraBody-tint\" x=\"171.3\" y=\"231.2\" width=\"62.6\" height=\"104.7\" rx=\"8.2\" /><rect class=\"w-cameraBody-tint\" x=\"175.1\" y=\"237.7\" width=\"36\" height=\"92.1\" rx=\"4.8\" /><rect class=\"w-cameraBody-tint\" x=\"177.1\" y=\"239.4\" width=\"33.3\" height=\"67.3\" rx=\"4.8\" /><path class=\"w-cameraBody-det\" d=\"M178.5,244.5 L209.4,244.5\" /><path class=\"w-cameraBody-det\" d=\"M178.5,249.2 L209.4,249.2\" /><path class=\"w-cameraBody-det\" d=\"M178.5,254 L209.4,254\" /><path class=\"w-cameraBody-det\" d=\"M178.5,258.7 L209.4,258.7\" /><path class=\"w-cameraBody-det\" d=\"M178.5,287.3 L209.4,287.3\" /><path class=\"w-cameraBody-det\" d=\"M178.5,292.1 L209.4,292.1\" /><path class=\"w-cameraBody-det\" d=\"M178.5,296.8 L209.4,296.8\" /><path class=\"w-cameraBody-det\" d=\"M178.5,301.6 L209.4,301.6\" /><rect class=\"w-cameraBody-dark\" x=\"193.1\" y=\"271.3\" width=\"14.6\" height=\"4.1\" rx=\"1.7\" /></g> <circle class=\"w-cameraBody-dark\" cx=\"216.2\" cy=\"273.4\" r=\"2\" /> <circle class=\"w-cameraBody-dark\" cx=\"216.2\" cy=\"284.2\" r=\"2\" /> <circle class=\"w-cameraBody-dark\" cx=\"216.2\" cy=\"295.1\" r=\"2\" /> <path class=\"w-cameraBody-det\" d=\"M233.9,150.6 L233.9,423.6\" /> <text class=\"w-cameraBody-engraving\" x=\"224.7\" y=\"277.8\" font-size=\"12.6\">M</text> <text class=\"w-cameraBody-engraving\" x=\"224.7\" y=\"288.7\" font-size=\"12.6\">C</text> <text class=\"w-cameraBody-engraving\" x=\"224.7\" y=\"299.6\" font-size=\"12.6\">S</text> ", "shapes": {"vf-selector": [141.1, 71.7, 166.9, 116.6], "control-ring": [78.2, 119.7, 109.5, 417.2], "aperture": [116.9, 116.6, 148.9, 419.6], "viewfinder": [306.3, 37.4, 365.8, 151.3], "diopter": [314.1, 51.3, 342.0, 124.8], "lcd": [333.2, 150.6, 339.0, 423.6], "focus-switch": [171.3, 231.2, 233.9, 335.9]}}};
  /* GEN:END */

  var P = 'w-cameraBody-';
  var VIEW_NAME = { back: 'Back', front: 'Front', side: 'Side' };
  var CHECK = '<b class="w-cameraBody-lbl">Not confirmed yet</b> This is the recommended setup. Test it once on your camera (lesson "Six presses").';

  // Every text below comes from FACTS 2, 3, 7, 8 and pages 02, 07, 09.
  var C = {
    'rear-dial': { life: 'I', name: 'Rear command dial', where: 'On the back, top right, under your thumb.',
      does: 'Press it and AUTO1, AUTO2, AUTO3 appear. Turn to pick, press again. It also sizes the focus frame: tilt the focus stick, then turn this dial.', check: true, scr: 'iso' },
    'ael-afl': { life: 'F', name: 'AEL/AFL button', where: 'On the back, between DRIVE/DELETE and the rear dial.',
      does: 'AF-ON: it focuses when you press it. With the switch on M the distance then stays. Thumb focuses, finger shoots.', check: true, scr: 'focus' },
    'drive-delete': { name: 'DRIVE/DELETE button', where: 'On the back, left of AEL/AFL.',
      does: 'A burst or timer sign on the screen? Press it and pick STILL IMAGE.', scr: 'drive' },
    'q': { name: 'Q button', where: 'On the back, at the right edge, under your thumb.',
      does: 'Opens the Quick Menu: 16 tiles. Stick to move, rear dial to change, Q again to close.', scr: 'q' },
    'focus-stick': { name: 'Focus stick', where: 'On the back, the top one of the four controls beside the screen.',
      does: 'Moves the focus frame, the small square on the screen. Tilt it, then turn the rear dial to change the frame size. In the menus it moves you around.', scr: 'stick' },
    'menu-ok': { name: 'MENU/OK button', where: 'On the back, below the focus stick.',
      does: 'Opens the menus and confirms a choice. Lost in a menu? Half-press the shutter button.', scr: 'menu' },
    'play': { name: 'PLAY button', where: 'On the back, below MENU/OK.',
      does: 'Shows your photos. IMAGE DISP. is OFF, so a photo only appears when you ask: the next moment is in front of you.', scr: 'play' },
    'disp-back': { name: 'DISP/BACK button', where: 'On the back, the lowest of the four.',
      does: 'More or less information on the screen, and one step back in a menu. No distance scale? Press it until the scale returns. Each finder remembers its own view.', scr: 'disp' },
    'viewfinder': { name: 'Viewfinder', where: 'On the back, top left.',
      does: 'Two finders in one window. Optical shows people before they enter the frame. Electronic shows the finished photo. Start with the electronic one: it shows faces and focus (opinion).', scr: 'finder' },
    'diopter': { name: 'Diopter control', where: 'On the back, left of the viewfinder.',
      does: 'The finder looks blurred? Turn the diopter control.', scr: 'live' },
    'lcd': { name: 'Screen', where: 'On the back. It tilts up and down.',
      does: 'TOUCH SCREEN SETTING is OFF, so a nose or thumb cannot move the focus frame. The bottom line shows your five letters: glance at it before you shoot.', scr: 'live' },
    'exp-dial': { life: 'E', name: 'Exposure dial', where: 'On top, in the right corner.',
      does: 'Start at 0. Plus makes the photo brighter, minus darker, in thirds of a stop.', scr: 'live' },
    'shutter-button': { name: 'Shutter button', where: 'On top, on the right, inside the ON/OFF switch.',
      does: 'Half-press = get ready, full press = photo. On S the half-press focuses, on C it keeps following, on M press straight through.', scr: 'live' },
    'power': { name: 'ON/OFF switch', where: 'On top, a ring round the shutter button.',
      does: 'Slide its lever. After the camera sleeps or is switched off, press AEL/AFL again and check the ISO mode.', scr: 'live' },
    'shutter-iso-dial': { name: 'Shutter speed and ISO dial', where: 'On top, next to the hot shoe.',
      does: 'Leave both on A. Turn it for the shutter speed; lift and turn for ISO. Your ISO mode on the rear dial does this job.', scr: 'live' },
    'hot-shoe': { name: 'Hot shoe', where: 'On top, in the middle.', does: 'For a flash or an accessory. Nothing to set here for the street.', scr: 'live' },
    'fn2': { name: 'Fn2 button', where: 'On the front, in the centre of the viewfinder selector.',
      does: 'FACE DETECTION ON/OFF: off in crowds, on for one person. Confirmed on your camera. In the optical finder it cannot switch faces on: use the electronic finder or the screen.', scr: 'face' },
    'vf-selector': { name: 'Viewfinder selector', where: 'On the front, the lever round Fn2.',
      does: 'Pull it: the other finder, optical or electronic. Turn and hold it: ND FILTER on or off, like sunglasses for f/2 in the sun.', check: true, scr: 'nd' },
    'af-lamp': { name: 'Lamp', where: 'On the front, between Fn2 and the flash.',
      does: 'AF ILLUMINATOR is OFF: a lamp in someone\u2019s eyes ends the moment. The same lamp counts down the self-timer, which is OFF too.', scr: 'live' },
    'flash': { name: 'Flash', where: 'On the front, above the lens.',
      does: 'FLASH FUNCTION SETTING is OFF. At night, with permission: TTL, from Quick Menu tile 11. The flash needs SOUND & FLASH ON.', scr: 'live' },
    'aperture': { life: 'A', name: 'Aperture ring', where: 'On the lens, the ring nearest the body.',
      does: 'f/8 by day, f/2 in the dark (f/2.8 where there is a little more light). Never on its own A.', scr: 'live' },
    'control-ring': { name: 'Control ring', where: 'On the lens, the knurled ring in front of the aperture ring.',
      does: 'OFF in your setup: it is easy to knock. With the switch on M it still focuses by hand.', scr: 'live' },
    'focus-switch': { life: 'F', name: 'Focus switch S/C/M', where: 'On the left side of the body, next to the lens.',
      does: 'M by day: AEL/AFL focuses. S in the dark: half-press the shutter. C for one moving person, with Fn2.', scr: 'live' }
  };

  function badge(c) {
    return c.life ? '<span class="' + P + 'b ' + P + 'b-' + c.life + '">' + c.life + '</span>' : '';
  }

  function mount(root, opts) {
    opts = opts || {};
    var views = (opts.views || ['back', 'front', 'side']).filter(function (v) { return VIEWS[v]; });
    var view = views.indexOf(opts.view) >= 0 ? opts.view : views[0];
    var goal = opts.goal && (opts.goal.controls || (opts.goal.control ? [opts.goal.control] : null));
    var found = {};
    var done = false;
    var sel = null;
    var st = { iso: 0, isoOpen: false, face: false, nd: false, evf: true, disp: 0, stick: 0, focused: false };
    var listeners = [], timers = [];
    function on(t, ev, fn) { t.addEventListener(ev, fn); listeners.push([t, ev, fn]); }
    function later(fn, ms) { timers.push(setTimeout(fn, ms)); }

    root.classList.add(P + 'root');
    root.innerHTML =
      (opts.prompt || goal ? '<div class="' + P + 'ask">' + (opts.prompt ? '<p class="' + P + 'prompt">' + esc(opts.prompt) + '</p>' : '') +
        (goal ? '<p class="' + P + 'goal" aria-live="polite"></p>' : '') + '</div>' : '') +
      (views.length > 1 ? '<div class="' + P + 'tabs" role="tablist" aria-label="Side of the camera">' +
        views.map(function (v) { return '<button type="button" role="tab" data-view="' + v + '">' + VIEW_NAME[v] + '</button>'; }).join('') + '</div>' : '') +
      '<div class="' + P + 'stage"></div>' +
      '<div class="' + P + 'card" aria-live="polite"></div>' +
      '<p class="' + P + 'or">Or pick by name:</p>' +
      '<div class="' + P + 'chips" role="group" aria-label="Controls on this side"></div>';
    var stage = root.querySelector('.' + P + 'stage');
    var chips = root.querySelector('.' + P + 'chips');
    var card = root.querySelector('.' + P + 'card');
    var goalEl = root.querySelector('.' + P + 'goal');

    function draw() {
      var V = VIEWS[view], vb = V.vb;
      stage.innerHTML = '<svg class="' + P + 'svg" viewBox="' + vb.join(' ') + '" role="img" aria-label="' + VIEW_NAME[view] + ' of the X100VI">' +
        '<g class="' + P + 'art">' + V.art + '</g></svg>' +
        (view === 'back' ? '<div class="' + P + 'lcd" aria-hidden="true"><div class="' + P + 'scr"></div></div>' : '');
      if (view === 'back') {
        var s = V.shapes.lcd, lcd = stage.querySelector('.' + P + 'lcd');
        lcd.style.left = ((s[0] - vb[0]) / vb[2] * 100) + '%';
        lcd.style.top = ((s[1] - vb[1]) / vb[3] * 100) + '%';
        lcd.style.width = ((s[2] - s[0]) / vb[2] * 100) + '%';
        lcd.style.height = ((s[3] - s[1]) / vb[3] * 100) + '%';
      }
      var keys = Object.keys(V.shapes).filter(function (k) { return C[k]; });
      // A LIFE first, then the rest in drawing order
      keys.sort(function (a, b) { return (C[b].life ? 1 : 0) - (C[a].life ? 1 : 0); });
      chips.innerHTML = keys.map(function (k) {
        return '<button type="button" data-ctl="' + k + '">' + badge(C[k]) + '<span>' + esc(C[k].name) + '</span></button>';
      }).join('');
      root.querySelectorAll('[data-view]').forEach(function (b) { b.setAttribute('aria-selected', String(b.dataset.view === view)); });
      if (sel && !V.shapes[sel]) sel = null;
      mark();
      renderCard(false);
    }

    function mark() {
      stage.querySelectorAll('[data-ctl]').forEach(function (g) {
        g.classList.toggle(P + 'sel', g.getAttribute('data-ctl') === sel);
        g.classList.toggle(P + 'found', !!found[g.getAttribute('data-ctl')] && g.getAttribute('data-ctl') !== sel);
      });
      chips.querySelectorAll('[data-ctl]').forEach(function (b) { b.setAttribute('aria-pressed', String(b.dataset.ctl === sel)); });
    }

    // ------------------------------------------------------------ screens
    function lifeLine() {
      var iso = ['AUTO1', 'AUTO2', 'AUTO3'][st.iso];
      return '<div class="' + P + 'line">' + [['A', 'f/8'], ['L', 'C1'], ['I', iso], ['F', 'M'], ['E', '0']].map(function (p) {
        return '<span class="' + P + 'v ' + P + 'v-' + p[0] + '">' + p[1] + '</span>';
      }).join('') + '</div>';
    }
    function scale(blue) {
      return '<div class="' + P + 'scale"><i class="' + P + 'white"></i>' + (blue ? '<i class="' + P + 'blue"></i>' : '') + '</div>';
    }
    function frame() { return '<i class="' + P + 'frame ' + P + 'pos' + st.stick + (st.focused ? ' ' + P + 'ok' : '') + '"></i>'; }
    function screen(kind) {
      switch (kind) {
        case 'q':
          var t = ''; for (var i = 1; i <= 16; i++) t += '<i' + (i === 1 ? ' class="' + P + 'cur"' : '') + '>' + i + '</i>';
          return '<div class="' + P + 'title">QUICK MENU</div><div class="' + P + 'grid">' + t + '</div>';
        case 'menu':
          return '<div class="' + P + 'menu"><div class="' + P + 'mtabs"><i class="' + P + 'cur">I.Q.</i><i>AF/MF</i><i>SHOOT</i><i>FLASH</i><i>SET UP</i></div>' +
            '<div class="' + P + 'mrows"><i class="' + P + 'cur">IMAGE SIZE</i><i>IMAGE QUALITY</i><i>RAW RECORDING</i><i>FILM SIMULATION</i></div></div>';
        case 'iso':
          if (!st.isoOpen) return '<div class="' + P + 'title">ISO AUTO: ' + ['AUTO1', 'AUTO2', 'AUTO3'][st.iso] + '</div>' + frame() + lifeLine();
          return '<div class="' + P + 'title">ISO AUTO SETTING</div><div class="' + P + 'list">' +
            [['AUTO1', '1/250'], ['AUTO2', '1/125'], ['AUTO3', '1/500']].map(function (m, i) {
              return '<i' + (i === st.iso ? ' class="' + P + 'cur"' : '') + '><b>' + m[0] + '</b> slowest ' + m[1] + '</i>';
            }).join('') + '</div>';
        case 'focus':
          return frame() + scale(true) + '<div class="' + P + 'note">' + (st.focused ? 'Focused at 3 m. The distance stays.' : 'Point at something about 3 m away.') + '</div>' + lifeLine();
        case 'stick':
          return frame() + '<div class="' + P + 'note">Focus frame moved</div>' + lifeLine();
        case 'drive':
          return '<div class="' + P + 'title">DRIVE SETTING</div><div class="' + P + 'list"><i class="' + P + 'cur"><b>STILL IMAGE</b></i><i>burst, timer: not now</i></div>';
        case 'play':
          return '<img class="' + P + 'photo" alt="" src="' + new URL('../../camera/img/look-c1.jpg', BASE).href + '"><div class="' + P + 'note">PLAY: your last photo</div>';
        case 'disp':
          return st.disp === 2 ? '<div class="' + P + 'note">Clean view: no information</div>'
            : (st.disp === 1 ? frame() + lifeLine() : frame() + scale(true) + lifeLine());
        case 'finder':
          return '<div class="' + P + 'title">' + (st.evf ? 'ELECTRONIC FINDER' : 'OPTICAL FINDER') + '</div><div class="' + P + 'note">' +
            (st.evf ? 'You see the finished photo: faces, focus, brightness.' : 'You see the street itself, and people before they enter the frame.') + '</div>';
        case 'face':
          return '<i class="' + P + 'face' + (st.face ? ' ' + P + 'on' : '') + '"></i><div class="' + P + 'note">' +
            (st.face ? 'FACE DETECTION ON: one person' : 'FACE DETECTION OFF: crowds') + '</div>' + lifeLine();
        case 'nd':
          return (st.nd ? '<div class="' + P + 'nd">ND</div>' : '') + frame() + '<div class="' + P + 'note">' +
            (st.nd ? 'ND FILTER on: f/2 in the sun' : 'ND FILTER off') + '</div>' + lifeLine();
        default:
          return frame() + scale(false) + lifeLine();
      }
    }
    function showScreen(kind) {
      var s = view === 'back' ? stage.querySelector('.' + P + 'scr') : card.querySelector('.' + P + 'scr');
      if (!s) return;
      s.innerHTML = screen(kind);
      if (!reduced()) { s.classList.remove(P + 'in'); void s.offsetWidth; s.classList.add(P + 'in'); }
    }

    // a second tap on the same control moves its screen on (press again, next state)
    function step(k) {
      // rear dial: open, then each tap turns one step; after AUTO3 it closes on AUTO1
      if (k === 'rear-dial') { if (!st.isoOpen) st.isoOpen = true; else if (st.iso < 2) st.iso++; else { st.iso = 0; st.isoOpen = false; } }
      if (k === 'ael-afl') st.focused = true;
      if (k === 'focus-stick') st.stick = (st.stick + 1) % 5;
      if (k === 'disp-back') st.disp = (st.disp + 1) % 3;
      if (k === 'fn2') st.face = !st.face;
      if (k === 'vf-selector') st.nd = !st.nd;
      if (k === 'viewfinder') st.evf = !st.evf;
    }
    function firstTap(k) {
      if (k === 'rear-dial') st.isoOpen = true;
      if (k === 'ael-afl') { st.focused = false; later(function () { if (sel === 'ael-afl') { st.focused = true; showScreen('focus'); } }, reduced() ? 0 : 350); }
      if (k === 'fn2') st.face = !st.face;
      if (k === 'vf-selector') st.nd = !st.nd;
      if (k === 'disp-back') st.disp = (st.disp + 1) % 3;
      if (k === 'focus-stick') st.stick = (st.stick + 1) % 5;
    }

    function renderCard(animate) {
      if (!sel) {
        card.innerHTML = '<p class="' + P + 'hint">Tap a control on the camera, or a name below.</p>';
        if (view === 'back') showScreen('live');
        return;
      }
      var c = C[sel];
      card.innerHTML = '<div class="' + P + 'head">' + badge(c) + '<div><h3>' + esc(c.name) + '</h3><p class="' + P + 'where">' + esc(c.where) + '</p></div></div>' +
        '<p class="' + P + 'does">' + esc(c.does) + '</p>' +
        (view !== 'back' && c.scr !== 'live' ? '<div class="' + P + 'mini" aria-hidden="true"><div class="' + P + 'scr"></div></div>' : '') +
        (c.check ? '<p class="' + P + 'check">' + CHECK + '</p>' : '') +
        (['rear-dial', 'fn2', 'vf-selector', 'disp-back', 'focus-stick', 'viewfinder'].indexOf(sel) >= 0 ? '<p class="' + P + 'again">Tap it again to press again.</p>' : '');
      if (animate && !reduced()) { card.classList.remove(P + 'in'); void card.offsetWidth; card.classList.add(P + 'in'); }
      showScreen(c.scr);
    }

    function select(k) {
      if (!C[k]) return;
      if (k === sel) step(k); else { sel = k; firstTap(k); }
      mark();
      renderCard(true);
      if (goal && !done) {
        if (goal.indexOf(k) >= 0) found[k] = true;
        var left = goal.filter(function (g) { return !found[g]; });
        mark();
        if (!left.length) {
          done = true;
          goalEl.className = P + 'goal ' + P + 'good';
          goalEl.textContent = goal.length > 1 ? 'All found. Now find them on your own camera, eyes shut.' : 'Found it. Now find it on your own camera, eyes shut.';
          if (typeof opts.onDone === 'function') opts.onDone({ correct: true });
        } else if (goal.indexOf(k) >= 0) {
          goalEl.className = P + 'goal';
          goalEl.textContent = (goal.length - left.length) + ' of ' + goal.length + ' found.';
        } else {
          goalEl.className = P + 'goal';
          goalEl.textContent = 'That is the ' + C[k].name + '. Keep looking.';
        }
      }
    }

    // nearest control to a tap, within 28 px
    function nearest(x, y) {
      var svg = stage.querySelector('svg'); if (!svg) return null;
      var r = svg.getBoundingClientRect(), V = VIEWS[view], vb = V.vb, sc = r.width / vb[2];
      var px = vb[0] + (x - r.left) / sc, py = vb[1] + (y - r.top) / sc;
      var best = null, bd = 1e9, ba = 1e12;
      Object.keys(V.shapes).forEach(function (k) {
        if (!C[k]) return;
        var s = V.shapes[k];
        var dx = Math.max(s[0] - px, 0, px - s[2]), dy = Math.max(s[1] - py, 0, py - s[3]);
        var d = Math.sqrt(dx * dx + dy * dy), a = (s[2] - s[0]) * (s[3] - s[1]);
        if (d < bd - 0.01 || (Math.abs(d - bd) <= 0.01 && a < ba)) { best = k; bd = d; ba = a; }
      });
      return bd * sc <= 28 ? best : null;
    }

    on(stage, 'click', function (e) { var k = nearest(e.clientX, e.clientY); if (k) select(k); });
    on(chips, 'click', function (e) { var b = e.target.closest('[data-ctl]'); if (b) select(b.dataset.ctl); });
    on(root, 'click', function (e) {
      var b = e.target.closest('[data-view]'); if (!b || b.dataset.view === view) return;
      view = b.dataset.view; draw();
    });

    draw();
    if (opts.control && C[opts.control]) {
      if (!VIEWS[view].shapes[opts.control]) { var v2 = views.filter(function (v) { return VIEWS[v].shapes[opts.control]; })[0]; if (v2) { view = v2; draw(); } }
      sel = opts.control; firstTap(sel); mark(); renderCard(false);
    }
    if (goal) goalEl.textContent = goal.length > 1 ? 'Find ' + goal.length + ' controls.' : 'Find it on the drawing.';

    return {
      destroy: function () {
        listeners.forEach(function (l) { l[0].removeEventListener(l[1], l[2]); });
        timers.forEach(clearTimeout);
        root.innerHTML = ''; root.classList.remove(P + 'root');
      }
    };
  }

  window.PocketWidgets = window.PocketWidgets || {};
  window.PocketWidgets.cameraBody = { mount: mount };
})();
