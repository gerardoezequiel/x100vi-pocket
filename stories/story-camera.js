/*
 * Story 1: Your camera in 60 seconds.
 * A black X100VI built in 3D from the measured drawings (art/camera, 8.7 units per mm): faces, a 30-sided lens barrel whose
 * aperture ring really turns, standing dials, a lit rear screen. Scrolling turns the camera to each A LIFE control.
 * Facts: FACTS 2 (A LIFE, before leaving), 3 (buttons; rear dial press and AEL/AFL are the recommended setup, not confirmed), 4 (ISO modes).
 */
(function () {
  'use strict';
  var ART = {"front": "<path class=\"ps-a-out\" d=\"M73.5,115 Q73.5,110.6 78,110.6 L314.8,110.6 C339.1,110.6 336.6,76 359.6,76 L782,76 Q785.8,76 785.8,79.8 L786.5,486.2 Q786.5,493.3 778.8,493.3 L81.2,493.3 Q73.5,493.3 73.5,486.2 Z\"/><path class=\"ps-a-skin\" d=\"M73.5,196.3 L786.2,196.3 L786.5,479.2 L73.5,479.2 Z\"/><path class=\"ps-a-det\" d=\"M220.7,196.3 L220.7,479.2\"/><path class=\"ps-a-det\" d=\"M73.5,479.2 L786.5,479.2\"/><rect class=\"ps-a-out\" x=\"156.7\" y=\"144.5\" width=\"78.1\" height=\"20.5\" rx=\"3.8\"/><rect class=\"ps-a-pale\" x=\"160.6\" y=\"147.7\" width=\"70.4\" height=\"14.7\" rx=\"1.9\"/><path class=\"ps-a-knurl\" d=\"M161.2,156L166.3,148.3M161.2,154.1L166.3,161.8M162.5,161.8L171.4,148.3M162.5,148.3L171.4,161.8M167.6,161.8L176.6,148.3M167.6,148.3L176.6,161.8M172.7,161.8L181.7,148.3M172.7,148.3L181.7,161.8M177.8,161.8L186.8,148.3M177.8,148.3L186.8,161.8M183,161.8L191.9,148.3M183,148.3L191.9,161.8M188.1,161.8L197,148.3M188.1,148.3L197,161.8M193.2,161.8L202.2,148.3M193.2,148.3L202.2,161.8M198.3,161.8L207.3,148.3M198.3,148.3L207.3,161.8M203.4,161.8L212.4,148.3M203.4,148.3L212.4,161.8M208.6,161.8L217.5,148.3M208.6,148.3L217.5,161.8M213.7,161.8L222.6,148.3M213.7,148.3L222.6,161.8M218.8,161.8L227.8,148.3M218.8,148.3L227.8,161.8M223.9,161.8L230.3,152.2M223.9,148.3L230.3,157.9M229,161.8L230.3,159.8M229,148.3L230.3,150.2\"/><g data-ctl=\"vf-selector\"><rect class=\"ps-a-tint\" x=\"293.7\" y=\"111.8\" width=\"17.3\" height=\"25.6\" rx=\"2.6\"/><path class=\"ps-a-det\" d=\"M299.4,113.1 L299.4,124.6\"/><path class=\"ps-a-det\" d=\"M305.2,113.1 L305.2,124.6\"/><circle class=\"ps-a-tint\" cx=\"302\" cy=\"159.2\" r=\"31.4\"/></g><g data-ctl=\"fn2\"><circle class=\"ps-a-tint\" cx=\"302\" cy=\"159.2\" r=\"24.3\"/></g><g data-ctl=\"af-lamp\"><circle class=\"ps-a-tint\" cx=\"375.6\" cy=\"115.7\" r=\"12.8\"/></g><g data-ctl=\"flash\"><rect class=\"ps-a-tint\" x=\"411.4\" y=\"102.9\" width=\"93.4\" height=\"24.3\" rx=\"3.2\"/><rect class=\"ps-a-det\" x=\"420.4\" y=\"106.1\" width=\"75.5\" height=\"17.9\" rx=\"1.3\"/><path class=\"ps-a-knurl\" d=\"M426.8,106.7 L426.8,123.4\"/><path class=\"ps-a-knurl\" d=\"M433.2,106.7 L433.2,123.4\"/><path class=\"ps-a-knurl\" d=\"M439.6,106.7 L439.6,123.4\"/><path class=\"ps-a-knurl\" d=\"M446,106.7 L446,123.4\"/><path class=\"ps-a-knurl\" d=\"M452.4,106.7 L452.4,123.4\"/><path class=\"ps-a-knurl\" d=\"M458.8,106.7 L458.8,123.4\"/><path class=\"ps-a-knurl\" d=\"M465.2,106.7 L465.2,123.4\"/><path class=\"ps-a-knurl\" d=\"M471.6,106.7 L471.6,123.4\"/><path class=\"ps-a-knurl\" d=\"M478,106.7 L478,123.4\"/><path class=\"ps-a-knurl\" d=\"M484.4,106.7 L484.4,123.4\"/><path class=\"ps-a-knurl\" d=\"M490.8,106.7 L490.8,123.4\"/></g><circle class=\"ps-a-pale\" cx=\"559.3\" cy=\"115.7\" r=\"5.8\"/><g data-ctl=\"viewfinder\"><rect class=\"ps-a-tint\" x=\"600.2\" y=\"90.1\" width=\"126.1\" height=\"93.4\" rx=\"9\"/><rect class=\"ps-a-det\" x=\"617.5\" y=\"103.5\" width=\"97.9\" height=\"69.1\" rx=\"3.8\"/><rect class=\"ps-a-pale\" x=\"627.1\" y=\"110.6\" width=\"74.2\" height=\"53.1\" rx=\"1.3\"/><circle class=\"ps-a-det\" cx=\"664.2\" cy=\"137.4\" r=\"19.2\"/></g> ", "back": "<path class=\"ps-a-out\" d=\"M69,83.7 Q69,78.6 74.2,78.6 L495.9,78.6 C510,78.6 512.6,85.6 519.6,95.2 C527.9,106.7 532.4,111.8 543.3,111.8 L783.9,111.8 Q789,111.8 789,117 L790.3,493.3 Q790.3,500.3 782.6,500.3 L76.1,500.3 Q69,500.3 69,493.3 Z\"/><path class=\"ps-a-skin\" d=\"M69,199.5 L93.4,199.5 L93.4,486.2 L69,486.2 Z\"/><path class=\"ps-a-skin\" d=\"M561.2,189.9 L790.3,189.9 L790.3,486.2 L561.2,486.2 Z\"/><path class=\"ps-a-det\" d=\"M69,486.9 L790.3,486.9\"/><g data-ctl=\"hot-shoe\"><path class=\"ps-a-tint\" d=\"M348.7,76 L348.7,101 L469,101 L469,76 L453.7,76 L453.7,85 L461.4,85 L461.4,92.6 L356.4,92.6 L356.4,85 L364.1,85 L364.1,76 Z\"/></g><path class=\"ps-a-skin\" d=\"M93.4,189.9 L93.4,99.7 Q93.4,84.3 108.7,84.3 L276.4,84.3 Q291.8,84.3 291.8,99.7 L291.8,189.9 Z\"/><g data-ctl=\"diopter\"><rect class=\"ps-a-tint\" x=\"97.2\" y=\"96.5\" width=\"14.1\" height=\"75.5\" rx=\"3.2\"/><path class=\"ps-a-det\" d=\"M98.5,102.9 L110,102.9\"/><path class=\"ps-a-det\" d=\"M98.5,108.6 L110,108.6\"/><path class=\"ps-a-det\" d=\"M98.5,114.4 L110,114.4\"/><path class=\"ps-a-det\" d=\"M98.5,120.2 L110,120.2\"/><path class=\"ps-a-det\" d=\"M98.5,125.9 L110,125.9\"/><path class=\"ps-a-det\" d=\"M98.5,131.7 L110,131.7\"/><path class=\"ps-a-det\" d=\"M98.5,137.4 L110,137.4\"/><path class=\"ps-a-det\" d=\"M98.5,143.2 L110,143.2\"/><path class=\"ps-a-det\" d=\"M98.5,149 L110,149\"/><path class=\"ps-a-det\" d=\"M98.5,154.7 L110,154.7\"/><path class=\"ps-a-det\" d=\"M98.5,160.5 L110,160.5\"/><path class=\"ps-a-det\" d=\"M98.5,166.2 L110,166.2\"/></g><g data-ctl=\"eye-sensor\"><rect class=\"ps-a-tint\" x=\"263\" y=\"113.8\" width=\"23\" height=\"55\" rx=\"5.1\"/></g><g data-ctl=\"lcd\"><rect class=\"ps-a-tint\" x=\"100.4\" y=\"189.9\" width=\"460.8\" height=\"296.3\" rx=\"5.1\"/><rect class=\"ps-a-det\" x=\"117\" y=\"198.2\" width=\"424.3\" height=\"281.6\" rx=\"3.2\"/><rect class=\"ps-a-det\" x=\"135\" y=\"219.4\" width=\"359\" height=\"241.3\" rx=\"0\"/></g><path class=\"ps-a-out\" d=\"M100.4,392.8 L87.6,392.8 Q73.5,394.7 73.5,411.4 L73.5,449.8 Q73.5,466.4 87.6,467.7 L100.4,467.7 Z\"/><g data-ctl=\"drive-delete\"><circle class=\"ps-a-tint\" cx=\"421.4\" cy=\"146.7\" r=\"14.7\"/></g><text class=\"ps-a-engraving ps-a-end\" x=\"399.3\" y=\"145\" font-size=\"12.2\">DRIVE</text><text class=\"ps-a-engraving ps-a-end\" x=\"399.3\" y=\"157.1\" font-size=\"12.2\">DELETE</text><g data-ctl=\"ael-afl\"><circle class=\"ps-a-tint\" cx=\"529.2\" cy=\"147\" r=\"14.7\"/></g><text class=\"ps-a-engraving ps-a-end\" x=\"508.1\" y=\"145\" font-size=\"12.2\">AEL</text><text class=\"ps-a-engraving ps-a-end\" x=\"508.1\" y=\"157.1\" font-size=\"12.2\">AFL</text><g data-ctl=\"rear-dial\"><rect class=\"ps-a-tint\" x=\"614.3\" y=\"136.8\" width=\"69.8\" height=\"21.8\" rx=\"2.6\"/><path class=\"ps-a-knurl\" d=\"M618.8,147.4L624.6,138.7M618.8,148L624.6,156.6M618.8,156L630.3,138.7M618.8,139.4L630.3,156.6M624.1,156.6L636.1,138.7M624.1,138.7L636.1,156.6M629.9,156.6L641.8,138.7M629.9,138.7L641.8,156.6M635.7,156.6L647.6,138.7M635.7,138.7L647.6,156.6M641.4,156.6L653.4,138.7M641.4,138.7L653.4,156.6M647.2,156.6L659.1,138.7M647.2,138.7L659.1,156.6M652.9,156.6L664.9,138.7M652.9,138.7L664.9,156.6M658.7,156.6L670.6,138.7M658.7,138.7L670.6,156.6M664.5,156.6L676.4,138.7M664.5,138.7L676.4,156.6M670.2,156.6L679.6,142.6M670.2,138.7L679.6,152.8M676,156.6L679.6,151.2M676,138.7L679.6,144.2\"/></g><g data-ctl=\"indicator-lamp\"><circle class=\"ps-a-tint\" cx=\"748.1\" cy=\"152.2\" r=\"5.8\"/></g><g data-ctl=\"q\"><circle class=\"ps-a-pale\" cx=\"769.2\" cy=\"219.4\" r=\"16\"/><circle class=\"ps-a-tint\" cx=\"769.2\" cy=\"219.4\" r=\"11.5\"/><text class=\"ps-a-engraving\" x=\"769.2\" y=\"223.9\" font-size=\"12.8\">Q</text></g><g data-ctl=\"focus-stick\"><circle class=\"ps-a-pale\" cx=\"601.5\" cy=\"245\" r=\"24.3\"/><circle class=\"ps-a-tint\" cx=\"601.5\" cy=\"245\" r=\"19.8\"/><circle class=\"ps-a-det\" cx=\"601.5\" cy=\"245\" r=\"12.2\"/></g><g data-ctl=\"menu-ok\"><circle class=\"ps-a-pale\" cx=\"601.5\" cy=\"316.6\" r=\"21.1\"/><circle class=\"ps-a-tint\" cx=\"601.5\" cy=\"316.6\" r=\"17.3\"/><text class=\"ps-a-engraving\" x=\"601.5\" y=\"317.5\" font-size=\"9.6\">MENU</text><text class=\"ps-a-engraving\" x=\"601.5\" y=\"327.7\" font-size=\"9.6\">OK</text></g><g data-ctl=\"play\"><circle class=\"ps-a-pale\" cx=\"601.5\" cy=\"380\" r=\"21.1\"/><circle class=\"ps-a-tint\" cx=\"601.5\" cy=\"380\" r=\"17.3\"/><text class=\"ps-a-engraving\" x=\"601.5\" y=\"383.5\" font-size=\"9.9\">PLAY</text></g><g data-ctl=\"disp-back\"><rect class=\"ps-a-pale\" x=\"579.8\" y=\"421\" width=\"62.1\" height=\"44.2\" rx=\"21.8\"/><circle class=\"ps-a-tint\" cx=\"601.5\" cy=\"442.7\" r=\"17.3\"/><text class=\"ps-a-engraving\" x=\"601.5\" y=\"441.6\" font-size=\"9.6\">DISP</text><text class=\"ps-a-engraving\" x=\"601.5\" y=\"451.9\" font-size=\"9.6\">BACK</text></g><path class=\"ps-a-det\" d=\"M626.5,437.6 L635.4,446.6 L631,451 L631,433.8 L635.4,438.2 L626.5,447.2\"/> ", "eye": "<g data-ctl=\"viewfinder\"><path class=\"ps-a-tint\" d=\"M165.7,193.1 C135.6,182.9 128.6,157.3 128.6,138.7 C128.6,106.1 155.4,79.8 188.1,79.8 C220.7,79.8 247.6,106.1 247.6,138.7 C247.6,157.3 240.6,182.9 210.5,193.1 Z\"/><circle class=\"ps-a-det\" cx=\"188.1\" cy=\"139.4\" r=\"45.4\"/><path class=\"ps-a-pale\" d=\"M167,113.1 L209.2,113.1 C217.5,119.5 222,129.8 222,140 C222,150.9 217.5,160.5 209.2,166.9 L167,166.9 C158.6,160.5 154.2,150.9 154.2,140 C154.2,129.8 158.6,119.5 167,113.1 Z\"/></g> ", "side": "<path class=\"ps-a-out\" d=\"M162.5,34 L307,34 Q309.7,34 310.4,37.4 L311.4,45.2 L334.5,150.6 L339,150.6 L339,432.8 Q339,437.6 333.5,437.6 L164.9,437.6 Q160.1,437.6 160.1,432.8 L160.1,36.4 Q160.1,34 162.5,34 Z\"/><path class=\"ps-a-skin\" d=\"M160.1,150.6 L334.5,150.6 L334.5,423.6 L160.1,423.6 Z\"/><g data-ctl=\"lcd\"><rect class=\"ps-a-tint\" x=\"333.2\" y=\"150.6\" width=\"5.8\" height=\"273\" rx=\"1\"/></g><path class=\"ps-a-det\" d=\"M160.1,423.6 L339,423.6\"/><path class=\"ps-a-out\" d=\"M197.2,150.3 L197.2,119 Q197.2,112.5 203.6,112.5 L209.4,112.5 Q215.9,112.5 215.9,119 L215.9,150.3 Z\"/><rect class=\"ps-a-det\" x=\"201.6\" y=\"122.4\" width=\"9.9\" height=\"22.1\" rx=\"3.1\"/><path class=\"ps-a-out\" d=\"M333.2,333.2 Q311.4,335.6 311.4,355.3 L311.4,385.9 Q312.1,404.6 333.2,406.3 Z\"/><path class=\"ps-a-det\" d=\"M231.5,150.6 L231.5,226.1 Q231.5,231.2 224.7,231.2 L179.8,231.2 Q171.3,231.2 171.3,239.7 L171.3,327.4 Q171.3,335.9 179.8,335.9 L224.7,335.9 Q231.5,335.9 231.5,341.7 L231.5,423.6\"/><g data-ctl=\"focus-switch\"><rect class=\"ps-a-tint\" x=\"171.3\" y=\"231.2\" width=\"62.6\" height=\"104.7\" rx=\"8.2\"/><rect class=\"ps-a-tint\" x=\"175.1\" y=\"237.7\" width=\"36\" height=\"92.1\" rx=\"4.8\"/></g><circle class=\"ps-a-dark\" cx=\"216.2\" cy=\"273.4\" r=\"2\"/><circle class=\"ps-a-dark\" cx=\"216.2\" cy=\"284.2\" r=\"2\"/><circle class=\"ps-a-dark\" cx=\"216.2\" cy=\"295.1\" r=\"2\"/><path class=\"ps-a-det\" d=\"M233.9,150.6 L233.9,423.6\"/><text class=\"ps-a-engraving\" x=\"224.7\" y=\"277.8\" font-size=\"12.6\">M</text><text class=\"ps-a-engraving\" x=\"224.7\" y=\"288.7\" font-size=\"12.6\">C</text><text class=\"ps-a-engraving\" x=\"224.7\" y=\"299.6\" font-size=\"12.6\">S</text> ", "knob": "<rect class=\"ps-a-tint\" x=\"177.1\" y=\"239.4\" width=\"33.3\" height=\"67.3\" rx=\"4.8\"/><path class=\"ps-a-det\" d=\"M178.5,244.5 L209.4,244.5\"/><path class=\"ps-a-det\" d=\"M178.5,249.2 L209.4,249.2\"/><path class=\"ps-a-det\" d=\"M178.5,254 L209.4,254\"/><path class=\"ps-a-det\" d=\"M178.5,258.7 L209.4,258.7\"/><path class=\"ps-a-det\" d=\"M178.5,287.3 L209.4,287.3\"/><path class=\"ps-a-det\" d=\"M178.5,292.1 L209.4,292.1\"/><path class=\"ps-a-det\" d=\"M178.5,296.8 L209.4,296.8\"/><path class=\"ps-a-det\" d=\"M178.5,301.6 L209.4,301.6\"/><rect class=\"ps-a-dark\" x=\"193.1\" y=\"271.3\" width=\"14.6\" height=\"4.1\" rx=\"1.7\"/>", "tall": "<g data-ctl=\"hot-shoe\"><rect class=\"ps-a-tint\" x=\"350.3\" y=\"180.8\" width=\"118.4\" height=\"112\" rx=\"1.9\"/><path class=\"ps-a-det\" d=\"M374,182.1 L374,275.5\"/><path class=\"ps-a-det\" d=\"M445,182.1 L445,275.5\"/><path class=\"ps-a-det\" d=\"M351,276.8 L468.1,276.8\"/><rect class=\"ps-a-det\" x=\"388.1\" y=\"205.1\" width=\"42.9\" height=\"75.5\" rx=\"5.1\"/><circle class=\"ps-a-det\" cx=\"409.2\" cy=\"231.4\" r=\"10.9\"/></g><circle class=\"ps-a-dark\" cx=\"369.5\" cy=\"158.4\" r=\"2.6\"/><circle class=\"ps-a-dark\" cx=\"448.9\" cy=\"158.4\" r=\"2.6\"/><text class=\"ps-a-engraving\" x=\"178.8\" y=\"216.7\" font-size=\"21.8\">X100VI</text><circle class=\"ps-a-det\" cx=\"327.9\" cy=\"235.8\" r=\"5.1\"/><path class=\"ps-a-det\" d=\"M319.6,235.8 L336.2,235.8\"/> ", "low": "<rect class=\"ps-a-dark\" x=\"471.3\" y=\"210.2\" width=\"10.2\" height=\"7\" rx=\"2.6\"/><text class=\"ps-a-engraving\" x=\"636.4\" y=\"208.6\" font-size=\"13.4\">ON</text><text class=\"ps-a-engraving\" x=\"667.8\" y=\"211.8\" font-size=\"13.4\">OFF</text><rect class=\"ps-a-dark\" x=\"655.6\" y=\"236.5\" width=\"30.1\" height=\"11.5\" rx=\"5.1\"/> ", "shutterDial": "<g data-ctl=\"shutter-iso-dial\"><circle class=\"ps-a-tint\" cx=\"553.2\" cy=\"213.8\" r=\"69.1\"/><path class=\"ps-a-knurl\" d=\"M617.8,213.8L622.3,213.8M617.7,218L622.2,218.3M617.3,222.2L621.7,222.8M616.6,226.4L621,227.2M615.6,230.5L620,231.6M614.4,234.5L618.7,236M612.9,238.5L617.1,240.2M611.2,242.3L615.2,244.3M609.2,246.1L613.1,248.3M606.9,249.7L610.7,252.2M604.5,253.1L608,255.8M601.8,256.4L605.2,259.3M598.9,259.5L602.1,262.6M595.8,262.4L598.8,265.7M592.6,265L595.3,268.6M589.1,267.5L591.6,271.2M585.5,269.7L587.8,273.6M581.8,271.7L583.8,275.8M577.9,273.5L579.7,277.6M574,275L575.4,279.2M569.9,276.2L571.1,280.5M565.8,277.2L566.7,281.6M561.6,277.8L562.2,282.3M557.4,278.3L557.7,282.7M553.2,278.4L553.2,282.9M549,278.3L548.7,282.7M544.8,277.8L544.2,282.3M540.6,277.2L539.7,281.6M536.5,276.2L535.3,280.5M532.4,275L531,279.2M528.5,273.5L526.7,277.6M524.6,271.7L522.6,275.8M520.9,269.7L518.6,273.6M517.3,267.5L514.8,271.2M513.8,265L511.1,268.6M510.6,262.4L507.6,265.7M507.5,259.5L504.3,262.6M504.6,256.4L501.2,259.3M501.9,253.1L498.4,255.8M499.5,249.7L495.7,252.2M497.2,246.1L493.3,248.3M495.2,242.3L491.2,244.3M493.5,238.5L489.3,240.2M492,234.5L487.7,236M490.8,230.5L486.4,231.6M489.8,226.4L485.4,227.2M489.1,222.2L484.7,222.8M488.7,218L484.2,218.3M488.6,213.8L484.1,213.8M488.7,209.5L484.2,209.2M489.1,205.3L484.7,204.7M489.8,201.1L485.4,200.3M490.8,197L486.4,195.9M492,193L487.7,191.5M493.5,189L489.3,187.3M495.2,185.2L491.2,183.2M497.2,181.4L493.3,179.2M499.5,177.8L495.7,175.4M501.9,174.4L498.4,171.7M504.6,171.1L501.2,168.2M507.5,168.1L504.3,164.9M510.6,165.2L507.6,161.8M513.8,162.5L511.1,158.9M517.3,160L514.8,156.3M520.9,157.8L518.6,153.9M524.6,155.8L522.6,151.8M528.5,154L526.7,149.9M532.4,152.6L531,148.3M536.5,151.3L535.3,147M540.6,150.4L539.7,146M544.8,149.7L544.2,145.2M549,149.3L548.7,144.8M553.2,149.1L553.2,144.6M557.4,149.3L557.7,144.8M561.6,149.7L562.2,145.2M565.8,150.4L566.7,146M569.9,151.3L571.1,147M574,152.6L575.4,148.3M577.9,154L579.7,149.9M581.8,155.8L583.8,151.8M585.5,157.8L587.8,153.9M589.1,160L591.6,156.3M592.6,162.5L595.3,158.9M595.8,165.2L598.8,161.8M598.9,168.1L602.1,164.9M601.8,171.1L605.2,168.2M604.5,174.4L608,171.7M606.9,177.8L610.7,175.4M609.2,181.4L613.1,179.2M611.2,185.2L615.2,183.2M612.9,189L617.1,187.3M614.4,193L618.7,191.5M615.6,197L620,195.9M616.6,201.1L621,200.3M617.3,205.3L621.7,204.7M617.7,209.5L622.2,209.2\"/><circle class=\"ps-a-tint\" cx=\"553.2\" cy=\"213.8\" r=\"60.2\"/><path class=\"ps-a-det\" d=\"M535.9,165.4 L545.5,190.4 L532.1,203.8 L506.5,193 Q515.4,174.4 535.9,165.4 Z\"/><rect class=\"ps-a-dark\" x=\"511.6\" y=\"169.3\" width=\"7\" height=\"5.1\" rx=\"0.6\"/><text class=\"ps-a-engraving\" x=\"534.6\" y=\"176.9\" font-size=\"7\" transform=\"rotate(62 534.6 174.4)\">160</text><text class=\"ps-a-engraving\" x=\"526.3\" y=\"185.2\" font-size=\"7\" transform=\"rotate(62 526.3 182.7)\">125</text><text class=\"ps-a-engraving\" x=\"514.8\" y=\"194.7\" font-size=\"12.2\" transform=\"rotate(45 514.8 190.4)\">A</text><text class=\"ps-a-engraving ps-a-start\" x=\"572.7\" y=\"164.1\" font-size=\"10.9\" transform=\"rotate(110 572.7 160.2)\">B</text><text class=\"ps-a-engraving ps-a-start\" x=\"586.3\" y=\"171.3\" font-size=\"10.9\" transform=\"rotate(125.5 586.3 167.4)\">T</text><text class=\"ps-a-engraving ps-a-start\" x=\"597.5\" y=\"181.8\" font-size=\"10.9\" transform=\"rotate(141 597.5 177.9)\">1</text><text class=\"ps-a-engraving ps-a-start\" x=\"605.4\" y=\"194.9\" font-size=\"10.9\" transform=\"rotate(156.5 605.4 191)\">2</text><text class=\"ps-a-engraving ps-a-start\" x=\"609.6\" y=\"209.7\" font-size=\"10.9\" transform=\"rotate(172 609.6 205.8)\">4</text><text class=\"ps-a-engraving ps-a-start\" x=\"609.7\" y=\"225.1\" font-size=\"10.9\" transform=\"rotate(187.5 609.7 221.2)\">8</text><text class=\"ps-a-engraving ps-a-start\" x=\"605.6\" y=\"239.9\" font-size=\"10.9\" transform=\"rotate(203 605.6 236)\">15</text><text class=\"ps-a-engraving ps-a-start\" x=\"597.8\" y=\"253.1\" font-size=\"10.9\" transform=\"rotate(218.5 597.8 249.2)\">30</text><text class=\"ps-a-engraving ps-a-start\" x=\"586.7\" y=\"263.7\" font-size=\"10.9\" transform=\"rotate(234 586.7 259.8)\">60</text><text class=\"ps-a-engraving ps-a-start\" x=\"573.1\" y=\"271\" font-size=\"10.9\" transform=\"rotate(249.5 573.1 267.1)\">125</text><text class=\"ps-a-engraving ps-a-start\" x=\"558.2\" y=\"274.4\" font-size=\"10.9\" transform=\"rotate(265 558.2 270.5)\">250</text><text class=\"ps-a-engraving ps-a-start\" x=\"542.8\" y=\"273.6\" font-size=\"10.9\" transform=\"rotate(280.5 542.8 269.8)\">500</text><text class=\"ps-a-engraving ps-a-start\" x=\"528.2\" y=\"268.8\" font-size=\"10.9\" transform=\"rotate(296 528.2 265)\">1000</text><text class=\"ps-a-engraving ps-a-start\" x=\"515.5\" y=\"260.3\" font-size=\"10.9\" transform=\"rotate(311.5 515.5 256.4)\">2000</text><text class=\"ps-a-engraving ps-a-start\" x=\"505.4\" y=\"248.6\" font-size=\"10.9\" transform=\"rotate(327 505.4 244.8)\">4000</text><text class=\"ps-a-engraving\" x=\"503.3\" y=\"219.9\" font-size=\"17.3\">A</text></g> ", "expDial": "<g data-ctl=\"exp-dial\"><circle class=\"ps-a-tint\" cx=\"731.4\" cy=\"242.2\" r=\"50.6\"/><path class=\"ps-a-knurl\" d=\"M778.2,242.2L782,242.2M778,246.1L781.8,246.4M777.5,249.9L781.3,250.6M776.7,253.7L780.5,254.7M775.6,257.4L779.3,258.7M774.2,261L777.7,262.5M772.5,264.5L775.9,266.3M770.6,267.8L773.8,269.9M768.3,270.9L771.3,273.3M765.8,273.9L768.6,276.5M763.1,276.6L765.7,279.4M760.1,279.1L762.5,282.1M757,281.4L759.1,284.6M753.7,283.3L755.5,286.7M750.2,285L751.7,288.5M746.6,286.4L747.9,290.1M742.9,287.5L743.9,291.3M739.1,288.3L739.8,292.1M735.3,288.8L735.6,292.6M731.4,289L731.4,292.8M727.6,288.8L727.3,292.6M723.8,288.3L723.1,292.1M720,287.5L719,291.3M716.3,286.4L715,290.1M712.7,285L711.1,288.5M709.2,283.3L707.4,286.7M705.9,281.4L703.8,284.6M702.7,279.1L700.4,282.1M699.8,276.6L697.2,279.4M697.1,273.9L694.2,276.5M694.6,270.9L691.5,273.3M692.3,267.8L689.1,269.9M690.4,264.5L687,266.3M688.7,261L685.1,262.5M687.3,257.4L683.6,258.7M686.1,253.7L682.4,254.7M685.4,249.9L681.6,250.6M684.9,246.1L681.1,246.4M684.7,242.2L680.9,242.2M684.9,238.4L681.1,238.1M685.4,234.6L681.6,233.9M686.1,230.8L682.4,229.8M687.3,227.1L683.6,225.8M688.7,223.5L685.1,221.9M690.4,220L687,218.2M692.3,216.7L689.1,214.6M694.6,213.5L691.5,211.2M697.1,210.6L694.2,208M699.8,207.9L697.2,205M702.7,205.4L700.4,202.3M705.9,203.1L703.8,199.9M709.2,201.2L707.4,197.8M712.7,199.5L711.1,195.9M716.3,198.1L715,194.4M720,196.9L719,193.2M723.8,196.2L723.1,192.4M727.6,195.7L727.3,191.9M731.4,195.5L731.4,191.7M735.3,195.7L735.6,191.9M739.1,196.2L739.8,192.4M742.9,196.9L743.9,193.2M746.6,198.1L747.9,194.4M750.2,199.5L751.7,195.9M753.7,201.2L755.5,197.8M757,203.1L759.1,199.9M760.1,205.4L762.5,202.3M763.1,207.9L765.7,205M765.8,210.6L768.6,208M768.3,213.5L771.3,211.2M770.6,216.7L773.8,214.6M772.5,220L775.9,218.2M774.2,223.5L777.7,221.9M775.6,227.1L779.3,225.8M776.7,230.8L780.5,229.8M777.5,234.6L781.3,233.9M778,238.4L781.8,238.1\"/><circle class=\"ps-a-tint\" cx=\"731.4\" cy=\"242.2\" r=\"46.4\"/><path class=\"ps-a-det\" d=\"M686.6,242.2 L690.5,242.2\"/><path class=\"ps-a-det\" d=\"M688.5,229.6 L692.1,230.7\"/><path class=\"ps-a-det\" d=\"M693.8,218 L697,220.1\"/><path class=\"ps-a-det\" d=\"M702.2,208.3 L704.7,211.2\"/><path class=\"ps-a-det\" d=\"M712.9,201.4 L714.5,204.9\"/><path class=\"ps-a-det\" d=\"M725.2,197.9 L725.7,201.7\"/><path class=\"ps-a-det\" d=\"M738,197.9 L737.4,201.7\"/><path class=\"ps-a-det\" d=\"M750.2,201.6 L748.6,205.1\"/><path class=\"ps-a-det\" d=\"M760.9,208.5 L758.4,211.4\"/><path class=\"ps-a-det\" d=\"M769.3,218.2 L766,220.3\"/><path class=\"ps-a-det\" d=\"M688.5,254.9 L692.1,253.8\"/><path class=\"ps-a-det\" d=\"M693.8,266.5 L697,264.4\"/><path class=\"ps-a-det\" d=\"M702.2,276.2 L704.7,273.2\"/><path class=\"ps-a-det\" d=\"M712.9,283 L714.5,279.5\"/><path class=\"ps-a-det\" d=\"M725.2,286.6 L725.7,282.8\"/><path class=\"ps-a-det\" d=\"M738,286.6 L737.4,282.8\"/><path class=\"ps-a-det\" d=\"M750.2,282.9 L748.6,279.4\"/><path class=\"ps-a-det\" d=\"M760.9,275.9 L758.4,273.1\"/><path class=\"ps-a-det\" d=\"M769.3,266.2 L766,264.2\"/><path class=\"ps-a-det\" d=\"M776.2,242.2 L772.4,242.2\"/><text class=\"ps-a-engraving\" x=\"698.2\" y=\"246.8\" font-size=\"12.8\">0</text><text class=\"ps-a-engraving\" x=\"709.7\" y=\"221.6\" font-size=\"12.8\" transform=\"rotate(49.2 709.7 217)\">+1</text><text class=\"ps-a-engraving\" x=\"736.3\" y=\"213.9\" font-size=\"12.8\" transform=\"rotate(98.4 736.3 209.3)\">+2</text><text class=\"ps-a-engraving\" x=\"759.5\" y=\"229\" font-size=\"12.8\" transform=\"rotate(147.6 759.5 224.4)\">+3</text><text class=\"ps-a-engraving\" x=\"764.7\" y=\"246.8\" font-size=\"12.8\" transform=\"rotate(180 764.7 242.2)\">C</text><text class=\"ps-a-engraving\" x=\"759.5\" y=\"264.6\" font-size=\"12.8\" transform=\"rotate(212.4 759.5 260.1)\">\u22123</text><text class=\"ps-a-engraving\" x=\"736.3\" y=\"279.7\" font-size=\"12.8\" transform=\"rotate(261.6 736.3 275.2)\">\u22122</text><text class=\"ps-a-engraving\" x=\"709.7\" y=\"272\" font-size=\"12.8\" transform=\"rotate(310.8 709.7 267.4)\">\u22121</text></g> ", "power": "<g data-ctl=\"power\"><path class=\"ps-a-tint\" d=\"M661.4,105.3 Q679.3,105.9 694.6,123.2 L684.4,133.4 L662.6,118.1 Z\"/><circle class=\"ps-a-tint\" cx=\"662\" cy=\"155.2\" r=\"39\"/><circle class=\"ps-a-det\" cx=\"662\" cy=\"155.2\" r=\"30.7\"/><path class=\"ps-a-dark\" d=\"M644.7,187.2 L651.1,190.4 L646,194.9 Z\"/></g> ", "button": "<g data-ctl=\"shutter-button\"><circle class=\"ps-a-tint\" cx=\"662\" cy=\"155.2\" r=\"21.1\"/><circle class=\"ps-a-det\" cx=\"662\" cy=\"155.2\" r=\"9\"/></g> ", "fn1": "<g data-ctl=\"fn1\"><circle class=\"ps-a-tint\" cx=\"739.4\" cy=\"158.4\" r=\"13.8\"/></g> "};
  // world units = drawing units. X to the right as you hold it, Y down, Z towards you. Origin: middle of the body.
  var X0 = 430, Y0 = 290, Z0 = 224, HZ = 92, TALL = 214, LOW = 179.4, BASE_Y = 203.3;
  var LX = 368 - X0, LY = 325 - Y0; // lens axis

  function build(view, k) {
    var mk = k.mk, css = k.css, add = k.add, E = k.EASE;
    var fit = mk('div', 'ps-c-fit', view), persp = mk('div', 'ps-c-persp', fit), rig = mk('div', 'ps-c-rig', persp);

    function plane(w, h, tf, cls, parent) { var d = mk('div', 'ps-c-f ' + (cls || ''), parent || rig); css(d, { width: w + 'px', height: h + 'px', transform: tf }); return d; }
    function art(el, key, vb) { var s = k.svg(vb, ART[key], 'ps-c-art', el); css(s, { width: vb[2] + 'px', height: vb[3] + 'px' }); return s; }
    // light: a black veil on each face, thinner when the face looks at you
    function veil(el, frames) { var v = mk('i', 'ps-c-veil', el); add(v, frames.map(function (f) { return [f[0], { opacity: f[1] }]; })); return v; }

    // ---- the turntable: ticks like a dial, so you feel the turn
    var table = plane(620, 620, 'rotateX(90deg) translate3d(-620px,-620px,' + -(BASE_Y + 3) + 'px) scale(2)', 'ps-c-table'), tk = '';
    for (var g = 0; g < 360; g += 5) { var big = g % 30 === 0, a1 = g * Math.PI / 180, r1 = big ? 268 : 282; tk += 'M' + (310 + r1 * Math.cos(a1)).toFixed(1) + ' ' + (310 + r1 * Math.sin(a1)).toFixed(1) + 'L' + (310 + 298 * Math.cos(a1)).toFixed(1) + ' ' + (310 + 298 * Math.sin(a1)).toFixed(1); }
    k.svg([0, 0, 620, 620], '<circle class="ps-t1" cx="310" cy="310" r="308"/><path class="ps-t2" d="' + tk + '"/>', 'ps-c-art', table);

    // ---- body faces
    var back = plane(690, 420, 'translate3d(' + (85 - X0) + 'px,' + (78 - 4 - Y0) + 'px,' + HZ + 'px)', 'ps-c-back');
    art(back, 'back', [85, 78, 690, 420]);
    var front = plane(686, 420, 'rotateY(180deg) translate3d(' + (87 - X0) + 'px,' + (75 - Y0) + 'px,' + HZ + 'px)');
    art(front, 'front', [87, 75, 686, 420]);
    var SK = 1.034, left = plane(153, 404, 'rotateY(-90deg) translate3d(' + (-HZ + 13) + 'px,' + (76 - Y0) + 'px,' + (X0 - 73.5) + 'px) scale(' + SK + ')');
    art(left, 'side', [172, 34, 153, 404]);
    var knob = mk('div', 'ps-c-knob', left); art(knob, 'knob', [172, 236, 42, 74]);
    function wall(w, tf) { var d = plane(w, 418, tf, 'ps-c-wall'); mk('i', '', d); return d; }
    wall(158, 'rotateY(90deg) translate3d(-79px,' + (76 - Y0) + 'px,' + (786.5 - X0) + 'px)').classList.add('ps-c-low');
    // rounded corners: two narrow strips each
    [[-342.5, 78, 180, 0], [-342.5, -78, 270, 0], [342.5, -78, 0, 1], [342.5, 78, 90, 1]].forEach(function (c) {
      [22.5, 67.5].forEach(function (a) {
        var deg = c[2] + a, d = wall(12.4, 'translate3d(' + c[0] + 'px,' + (76 - Y0) + 'px,' + c[1] + 'px) rotateY(' + (deg + (c[2] === 180 ? 90 : c[2] === 270 ? -90 : c[2] === 0 ? 90 : -90)) + 'deg) translate3d(-6.2px,0,13.6px)');
        if (c[3]) d.classList.add('ps-c-low');
      });
    });
    plane(713, 184, 'rotateX(-90deg) translate3d(-356.5px,-92px,' + BASE_Y + 'px)', 'ps-c-base');

    // ---- top plate, two levels
    var tall = plane(436, 184, 'rotateX(90deg) translate3d(' + (73.5 - X0) + 'px,-92px,' + TALL + 'px)', 'ps-c-plate ps-c-tall'); art(tall, 'tall', [73.5, 132, 436, 184]);
    plane(184, 35, 'rotateY(90deg) translate3d(-92px,' + -TALL + 'px,' + (509.5 - X0) + 'px)', 'ps-c-step');
    var low = plane(278, 184, 'rotateX(90deg) translate3d(' + (508.5 - X0) + 'px,-92px,' + LOW + 'px)', 'ps-c-plate ps-c-lowp'); art(low, 'low', [508.5, 132, 278, 184]);

    // ---- standing dials: stacked discs, the top one carries the engraving
    function dial(cx, cz, r, h0, h1, key, n) {
      var top;
      for (var i = 0; i <= n; i++) {
        var h = h0 + (h1 - h0) * i / n, d = plane(2 * r, 2 * r, 'rotateX(90deg) translate3d(' + (cx - X0 - r) + 'px,' + (cz - Z0 - r) + 'px,' + h + 'px)', 'ps-c-disc');
        if (i === n) { top = mk('div', 'ps-c-top', d); if (key) art(top, key, [cx - r, cz - r, 2 * r, 2 * r]); }
      }
      return top;
    }
    dial(553.2, 213.8, 70, LOW, 214, 'shutterDial', 6);
    dial(662, 155.2, 40, LOW, 204, 'power', 4);
    var shutterBtn = dial(662, 155.2, 22, 206, 211, 'button', 1);
    var expTop = dial(731.4, 242.2, 54, LOW, 200, 'expDial', 4);
    var fn1Top = dial(739.4, 158.4, 15, LOW, 184, 'fn1', 1);
    void shutterBtn;

    // ---- eyecup and hot shoe
    [8, 16, 24].forEach(function (z, i) { var d = plane(124, 110, 'translate3d(' + (126 - X0) + 'px,' + (80 - Y0) + 'px,' + (HZ + z) + 'px)', 'ps-c-eye'); if (i === 2) art(d, 'eye', [126, 84, 124, 110]); });

    // ---- lens barrel: 30 strips of 12 degrees; the numerals sit one stop (one strip) apart, as on the real ring
    var lens = mk('div', 'ps-c-group', rig); css(lens, { transform: 'translate3d(' + LX + 'px,' + LY + 'px,0)' });
    var ring = mk('div', 'ps-c-group', lens);
    var NUM = { '-36': 'A', '-24': '16', '-12': '11', 0: '8', 12: '5.6', 24: '4', 36: '2.8', 48: '2' }, hot = [];
    function strip(parent, phi, r, z0, len, cls) {
      var w = 2 * r * Math.tan(Math.PI / 30) + 0.9;
      return plane(w, len, 'rotateZ(' + phi + 'deg) rotateX(90deg) translate3d(' + (-w / 2) + 'px,' + (z0 - Z0) + 'px,' + r + 'px)', cls, parent);
    }
    for (var a = -180; a < 180; a += 12) {
      var lum = 0.5 + 0.5 * Math.cos((a + 24) * Math.PI / 180); // light from above left
      var s = strip(lens, a, 155, 19, 113, 'ps-c-barrel'); mk('i', 'ps-c-ringa', s); mk('i', 'ps-c-knurl', s); css(mk('i', 'ps-c-veil', s), { opacity: 0.62 - 0.62 * lum });
      if (a === 0) mk('i', 'ps-c-index', s);
      var q = strip(ring, a, 161, 93, 25, 'ps-c-apr');
      if (NUM[a] != null) { mk('b', 'ps-c-num', q, NUM[a]); }
      css(mk('i', 'ps-c-veil', q), { opacity: 0.5 - 0.5 * lum });
      if (a >= -48 && a <= 60) { var hl = mk('i', 'ps-c-hot', q); hot.push(hl); }
    }
    [84, 96, -84, -96].forEach(function (p) { strip(ring, p, 173, 88, 26, 'ps-c-tab'); });
    function disc(r, z, cls) { return plane(2 * r, 2 * r, 'rotateY(180deg) translate3d(' + -r + 'px,' + -r + 'px,' + (Z0 - z) + 'px)', cls, lens); }
    disc(153, 19, 'ps-c-lensback'); disc(145, 8.6, 'ps-c-lensface');
    var glass = disc(106, 40, 'ps-c-glass');
    k.svg([0, 0, 212, 212], '<circle class="ps-g1" cx="106" cy="106" r="104"/><circle class="ps-g2" cx="106" cy="106" r="89"/><circle class="ps-g3" cx="106" cy="106" r="70"/><circle class="ps-g4" cx="106" cy="106" r="52"/><circle class="ps-g5" cx="106" cy="106" r="30"/><path class="ps-g6" d="M46 82 A66 66 0 0 1 92 41"/><path class="ps-g7" d="M150 152 A62 62 0 0 1 120 168"/>', 'ps-c-art', glass);
    var glint = mk('i', 'ps-c-glint', glass);
    add(glint, [[0, { transform: 'translate(-26px,-10px)' }], [1, { transform: 'translate(46px,34px)' }]]);

    // ---- the rear screen, on
    var lcd = mk('div', 'ps-c-lcd', back), img = mk('img', '', lcd); img.alt = ''; img.decoding = 'async'; img.src = k.site + 'img/look-c1.jpg';
    var menu = mk('div', 'ps-c-menu', lcd); mk('b', '', menu, 'ISO AUTO SETTING');
    var rows = mk('div', 'ps-c-rows', menu), sel = mk('i', 'ps-c-sel', rows);
    ['AUTO1', 'AUTO2', 'AUTO3'].forEach(function (t, i) { var r = mk('span', '', rows); mk('b', '', r, t); mk('em', '', r, ['1/250', '1/125', '1/500'][i]); });
    var box = mk('i', 'ps-c-box', lcd);
    add(menu, [[2.36, { opacity: 0 }], [2.6, { opacity: 1 }], [3.4, { opacity: 1 }], [3.6, { opacity: 0 }]]);
    add(sel, [[2.66, { transform: 'translateY(0px)' }, E], [2.74, { transform: 'translateY(40px)' }], [2.79, { transform: 'translateY(40px)' }, E], [2.87, { transform: 'translateY(80px)' }], [2.91, { transform: 'translateY(80px)' }, E], [3, { transform: 'translateY(0px)' }]]);
    add(box, [[4.7, { opacity: 0, transform: 'scale(1.5)' }, E], [5, { opacity: 1, transform: 'scale(1)' }]]);

    // ---- highlights: an ink outline and the letter, on the camera itself
    function mark(el, l, at, x, y, size) { // the letters grow in the last picture, so they read at the small size
      var b = k.badge(l, el); b.classList.add('ps-c-badge'); css(b, { left: x + 'px', top: y + 'px' }); if (size) css(b, { width: size + 'px', height: size + 'px', fontSize: size * 0.66 + 'px' }); show(b, at, 0.6, 1.5); return b; }
    function show(el, at, sc, fin) { fin = 'scale(' + (fin || 1) + ')'; add(el, [[at - 0.34, { opacity: 0, transform: 'scale(' + (sc || 1) + ')' }, E], [at - 0.1, { opacity: 1, transform: 'scale(1)' }]].concat(at >= 6 ? [[6.5, { opacity: 1, transform: 'scale(1)' }, E], [6.9, { opacity: 1, transform: fin }]] : [[at + 0.42, { opacity: 1, transform: 'scale(1)' }, E], [at + 0.7, { opacity: 0, transform: 'scale(1)' }], [6.55, { opacity: 0, transform: 'scale(1)' }, E], [6.9, { opacity: 1, transform: fin }]])); }
    function halo(parent, w, h, x, y, r) { var i = mk('i', 'ps-c-halo', parent); css(i, { width: w + 'px', height: h + 'px', left: x + 'px', top: y + 'px', borderRadius: r + 'px' }); return i; }
    hot.forEach(function (e) { show(e, 1); });
    var lowOver = plane(278, 184, 'rotateX(90deg) translate3d(' + (508.5 - X0) + 'px,-92px,' + (LOW + 7) + 'px)', 'ps-c-over');
    var overlayTop = plane(278, 184, 'rotateX(90deg) translate3d(' + (508.5 - X0) + 'px,-92px,' + (LOW + 23) + 'px)', 'ps-c-over');
    show(halo(lowOver, 48, 48, 739.4 - 508.5 - 24, 158.4 - 132 - 24, 24), 2, 1.5); mark(overlayTop, 'L', 2, 739.4 - 508.5 - 17, 158.4 - 132 - 72);
    show(halo(overlayTop, 122, 122, 731.4 - 508.5 - 61, 242.2 - 132 - 61, 61), 6, 1.2); mark(overlayTop, 'E', 6, 731.4 - 508.5 - 106, 242.2 - 132 + 14);
    var ringOver = strip(lens, 0, 168, 60, 90, 'ps-c-over'); mark(ringOver, 'A', 1, -4, -56, 42);
    show(halo(back, 86, 38, 614.3 - 85 - 8, 136.8 - 78 - 8, 10), 3, 1.25); mark(back, 'I', 3, 694 - 85, 147.7 - 78 - 17);
    show(halo(left, 74, 116, -6, 225.5 - 34, 14), 4, 1.15); mark(left, 'F', 4, 14, 174 - 34, 40);
    show(halo(back, 44, 44, 529.2 - 85 - 22, 147 - 78 - 22, 22), 5, 1.5); mark(back, 'F', 5, 557 - 85, 147 - 78 - 17);

    // ---- the parts that move under your fingers
    add(ring, [[0.55, { transform: 'rotateZ(-48deg)' }, E], [1.02, { transform: 'rotateZ(0deg)' }]]);
    var tf = function (z) { return { transform: 'translateZ(' + z + 'px)' }; };
    add(fn1Top, [[1.86, tf(0), E], [1.98, tf(-4)], [2.06, tf(-4), E], [2.16, tf(0)]]);
    add(knob, [[3.72, { transform: 'translateY(21.7px)' }, E], [4.04, { transform: 'translateY(0px)' }]]);
    add(expTop, [[5.66, { transform: 'rotate(0deg)' }, E], [5.8, { transform: 'rotate(-32.8deg)' }], [5.84, { transform: 'rotate(-32.8deg)' }, E], [5.99, { transform: 'rotate(0deg)' }], [6.1, { transform: 'rotate(0deg)' }, E], [6.24, { transform: 'rotate(32.8deg)' }], [6.28, { transform: 'rotate(32.8deg)' }, E], [6.42, { transform: 'rotate(0deg)' }]]);

    // ---- light on the faces as the camera turns
    veil(back, [[0, 0.7], [1, 0.7], [2, 0.45], [2.7, 0], [3.3, 0], [4, 0.45], [4.7, 0], [5.4, 0.1], [6, 0.5], [7, 0.3]]);
    veil(front, [[0, 0], [0.4, 0.12], [1, 0.6]]);
    veil(left, [[0, 0.4], [3, 0.4], [3.7, 0], [4.3, 0], [5, 0.5], [7, 0.45]]);
    veil(tall, [[0, 0.1], [1, 0], [2, 0.05], [3, 0.35], [5, 0.3], [6, 0], [7, 0]]);
    veil(low, [[0, 0.1], [1, 0], [2, 0], [3, 0.35], [5, 0.3], [6, 0], [7, 0]]);

    // ---- the camera move. Each pose puts one control in front of you: [x, y, z] in the world, tilt, turn, scale, place on the stage
    var P = [
      [[-20, 20, -40], -15, 213, 0.475, 8, 6],
      [[-58, -120, -119], -86, 0, 0.98, -4, -42],
      [[290, -190, -40], -55, -17, 0.96, 26, -34],
      [[219, -142, 92], -13, -14, 0.74, 92, -84],
      [[-356, -2, -60], -10, 70, 0.98, -20, 0],
      [[99, -143, 92], -14, 14, 0.8, 34, -84],
      [[290, -200, 18], -62, 13, 0.98, 14, -20],
      [[0, -100, -30], -59, -16, 0.5, 0, -46]
    ];
    var DR = [[0, 9], [-4, 3], [6, -5], [5, 5], [6, -7], [-4, 5], [-5, 6], [0, 8]]; // slow drift while a caption is up, so the camera never freezes under your thumb
    function pose(p, d, f) {
      return { transform: 'translate3d(' + p[4] + 'px,' + p[5] + 'px,0px) scale(' + p[3] + ') rotateX(' + (p[1] + d[0] * f) + 'deg) rotateY(' + (p[2] + d[1] * f) + 'deg) translate3d(' + -p[0][0] + 'px,' + -p[0][1] + 'px,' + -p[0][2] + 'px)' };
    }
    var fr = [];
    P.forEach(function (p, i) {
      if (i) fr.push([i - 0.2, pose(p, DR[i], -0.5)]);
      fr.push([i === P.length - 1 ? i : i + 0.3, pose(p, DR[i], 0.5), E]);
    });
    fr[0] = [0.12, pose(P[0], DR[0], 0.5), E]; fr.unshift([0, pose(P[0], DR[0], -0.2)]);
    add(rig, fr);

    return { resize: function () {
      var w = view.clientWidth, h = view.clientHeight, s = Math.min(w / 390, h / 470);
      css(fit, { transform: 'scale(' + Math.max(0.6, Math.min(1.5, s)).toFixed(3) + ')' });
    } };
  }

  window.PocketStories.stories.camera = {
    alt: 'A black X100VI turns as you scroll and shows each of the five A LIFE controls: aperture ring, Fn1, rear dial, focus switch with AEL/AFL, and exposure dial.',
    plate: [
      { b: 'A', name: 'Aperture', v: 'f/8', at: 1 }, { b: 'L', name: 'Look', v: 'C1', at: 2 }, { b: 'I', name: 'ISO mode', v: 'AUTO1', at: 3 },
      { b: 'F', name: 'Focus', v: 'M', at: 4 }, { b: 'E', name: 'Exposure', v: '0', at: 6 }
    ],
    steps: [
      { h: 'Your camera in 60 seconds', p: 'Five controls, five letters: A LIFE. Scroll, and the camera turns to each one.' },
      { b: 'A', h: 'Aperture: the ring', p: 'On the lens, nearest the body. f/8 by day, f/2 in the dark.' },
      { b: 'L', h: 'Look: Fn1', p: 'On top, next to the shutter button. One press opens C1 to C7. Start with C1.' },
      { b: 'I', h: 'ISO mode: the rear dial', p: 'Press, turn to pick AUTO1, 2 or 3, press again. Normal is AUTO1. Test this press once on your camera.' },
      { b: 'F', h: 'Focus: the side switch', p: 'M by day. S in the dark. C for one moving person.' },
      { b: 'F', h: 'On M: press AEL/AFL', p: 'Your thumb focuses once, then the shutter never waits. Test this button once too.' },
      { b: 'E', h: 'Exposure: the corner dial', p: 'Start at 0. Plus is brighter, minus is darker.' },
      { h: 'A, L, I, F, E. Ready.', p: 'Say the letters, set the values. The habit is the speed.' }
    ],
    end: {
      h: 'Try it: from memory',
      p: [],
      ask: [ // FACTS 2, 3, 9
        ['Which one opens your looks, C1 to C7?', ['Rear dial', 'Fn1', 'AEL/AFL'], 1, 'Fn1 is on top, next to the shutter button.'],
        ['It gets dark. Where does the aperture ring go?', ['f/2', 'f/8', 'f/11'], 0, 'f/2 lets in the most light.'],
        ['Snow looks grey in your photo. Which one do you turn?', ['Aperture ring', 'Rear dial', 'Exposure dial'], 2, 'Plus is brighter. On snow use +2/3.']
      ],
      hand: [['A', 'Aperture ring on f/8'], ['L', 'Fn1, then C1'], ['I', 'Rear dial: AUTO1'], ['F', 'Focus switch on M'], ['E', 'Exposure dial on 0']],
      go: ['Tap every control', '#/lesson/cam-tour-controls'], also: ['Drill: where is it?', '#/lesson/cam-drill'],
      small: ['Before you go out, set all five and check the battery. The shutter speed dial and the ISO dial stay on A.', 'The rear dial press and AEL/AFL are the recommended setup, not yet confirmed on your camera. Test them once: lesson "Six presses".']
    },
    build: build
  };
})();
