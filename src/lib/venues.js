/* ------------------------------------------------------------------
 * Stadium drawings, one per venue, in their own coordinates.
 *
 * Air Albania Stadium is drawn after viagogo's map of it. Its section names
 * are eBileta's sector codes exactly (E106, N205, V101...), so a section is
 * its sector by code. The stadium is symmetric about the halfway line, so
 * the east corners are the west ones mirrored.
 *
 * A venue: { id, name, sites, viewBox: [x, y, w, h], outline,
 *            pitch: { x, y, w, h } | stage: { x, y, w, h, label } | stage: { points, label, lx, ly }
 *                   (or a list of stages: one per floor when the floors are drawn side by side),
 *            texts: [{ x, y, text, size }]  words on the drawing itself, such as a floor's name,
 *            sections: [{ code, shape: 'rect', x, y, w, h } |
 *                       { code, shape: 'poly', points: [[x, y]...] } |
 *                       { code, shape: 'grid', x, y, w, h, cols, rows, table(row, col) },
 *                       + label: { x, y, size, rotate, bx, by }  (bx, by: where the ticket badge goes; optional)],
 *            covered: /re/  sectors the drawing shows inside another one (not listed under the map) }
 * ------------------------------------------------------------------ */
import { SK } from './sk.js';

const W = 1352;                                   // the halfway line is at W / 2
const flipX = x => W - x;

function rect(code, x, y, w, h, label) {
  return { code, shape: 'rect', x, y, w, h, label: Object.assign({ x: x + w / 2, y: y + h / 2, size: 22, rotate: 0 }, label) };
}
function poly(code, points, label) {
  const cx = points.reduce((a, p) => a + p[0], 0) / points.length;
  const cy = points.reduce((a, p) => a + p[1], 0) / points.length;
  return { code, shape: 'poly', points, label: Object.assign({ x: cx, y: cy, size: 13, rotate: 0 }, label) };
}
/* the same section on the other side of the halfway line */
function mirror(s, code) {
  if (s.shape === 'rect') return rect(code, W - s.x - s.w, s.y, s.w, s.h, { size: s.label.size, rotate: s.label.rotate });
  return poly(code, s.points.map(([x, y]) => [flipX(x), y]).reverse(),
    { x: flipX(s.label.x), y: s.label.y, size: s.label.size, rotate: -s.label.rotate });
}

/* ---------------- Air Albania Stadium, Tirana ----------------------- */

const west = {
  /* upper tier, north-west corner, outside in */
  E202: poly('E202', [[108, 205], [178, 176], [205, 268], [172, 288]], { x: 160, y: 236, size: 18, rotate: -20 }),
  E201: poly('E201', [[92, 224], [108, 205], [172, 288], [162, 298]], { x: 132, y: 256, size: 11, rotate: 50 }),
  N207: poly('N207', [[62, 258], [92, 224], [162, 298], [152, 310]], { x: 110, y: 276, size: 11, rotate: 38 }),
  N206: poly('N206', [[24, 288], [60, 258], [150, 312], [132, 335], [24, 335]], { x: 78, y: 314, size: 18 }),
  /* lower tier corner */
  E101: poly('E101', [[168, 304], [208, 290], [212, 343], [195, 355]], { x: 197, y: 324, size: 11 }),
  N106: poly('N106', [[145, 330], [166, 306], [194, 352], [205, 360], [140, 360]], { x: 168, y: 345, size: 11 }),
  /* upper east stand, west half */
  E203: rect('E203', 183, 163, 147, 107),
  E204: rect('E204', 340, 163, 134, 107),
  E205: rect('E205', 484, 163, 132, 107),
  /* lower east stand, west half */
  E102: rect('E102', 216, 281, 99, 62, { size: 20 }),
  E103: rect('E103', 325, 281, 133, 62, { size: 20 }),
  E104: rect('E104', 467, 281, 136, 62, { size: 20 }),
  /* north stand */
  N205: rect('N205', 22, 343, 105, 97), N204: rect('N204', 22, 452, 105, 130), N203: rect('N203', 22, 592, 105, 133),
  N202: rect('N202', 22, 735, 105, 133), N201: rect('N201', 22, 878, 105, 104),
  N105: rect('N105', 136, 368, 69, 90, { size: 18 }), N104: rect('N104', 136, 468, 69, 132, { size: 18 }),
  N103: rect('N103', 136, 610, 69, 132, { size: 18 }), N102: rect('N102', 136, 752, 69, 130, { size: 18 }),
  N101: rect('N101', 136, 892, 69, 90, { size: 18 }),
  /* west stand, west half */
  W101: rect('W101', 272, 1008, 46, 70, { size: 16, rotate: -90 }),
  W102: rect('W102', 327, 1008, 133, 58, { size: 20 }),
  W103: rect('W103', 468, 1008, 133, 58, { size: 20 })
};

const AIR_ALBANIA_SECTIONS = [
  ...Object.values(west),
  /* the middle of each long stand */
  rect('E206', 626, 163, 100, 107), rect('E105', 612, 281, 128, 62, { size: 20 }), rect('W104', 610, 1006, 132, 46, { size: 20 }),
  /* east corners: the west ones mirrored */
  mirror(west.E202, 'E210'), mirror(west.E201, 'E211'), mirror(west.N207, 'S201'), mirror(west.N206, 'S202'),
  mirror(west.E101, 'E109'), mirror(west.N106, 'S101'),
  mirror(west.E203, 'E209'), mirror(west.E204, 'E208'), mirror(west.E205, 'E207'),
  mirror(west.E102, 'E108'), mirror(west.E103, 'E107'), mirror(west.E104, 'E106'),
  mirror(west.W101, 'W107'), mirror(west.W102, 'W106'), mirror(west.W103, 'W105'),
  /* south stand: shaped like the north one, split differently (V is the visitors' end) */
  mirror(west.N205, 'S203'), mirror(west.N204, 'S204'),
  rect('S205', 1225, 595, 105, 108), rect('V201', 1225, 713, 105, 152), rect('V202', 1225, 876, 105, 106),
  rect('S102', 1147, 368, 69, 90, { size: 18 }), rect('S103', 1147, 468, 69, 132, { size: 18 }),
  rect('S104', 1147, 610, 69, 93, { size: 18 }), rect('V101', 1147, 713, 69, 42, { size: 16 }),
  rect('V102', 1147, 764, 69, 118, { size: 18 }), rect('V103', 1147, 892, 69, 90, { size: 18 })
];

/* ---------------- Pallati i Kongreseve, Tirana ---------------------- */

/* Posttick's seating chart for the hall (Max Amini), drawn after viagogo's
 * map of it. Posttick names its sectors "Block A1"; the sector code is the
 * short name, A1, which is what the drawing uses. One block holds seats at
 * several prices, so the map can be read per price (see StadiumMap). */
const KONGRESEVE_SECTIONS = [
  poly('D1', [[355, 228], [473, 203], [510, 425], [410, 442], [300, 475], [225, 515], [200, 462], [196, 420], [215, 355]], { x: 350, y: 348, size: 26 }),
  poly('D2', [[515, 218], [685, 210], [852, 218], [818, 422], [690, 413], [550, 422]], { x: 682, y: 305, size: 26 }),
  poly('D3', [[895, 208], [1015, 237], [1155, 375], [1170, 410], [1168, 462], [1140, 525], [1040, 488], [940, 455], [857, 433]], { x: 1012, y: 356, size: 26 }),
  poly('A5', [[551, 490], [813, 490], [770, 670], [690, 666], [594, 670]], { x: 681, y: 560, size: 24 }),
  poly('A4', [[380, 600], [463, 573], [478, 693], [380, 728], [295, 763], [318, 695], [345, 640]], { x: 390, y: 655, size: 24 }),
  poly('A6', [[892, 573], [975, 600], [1010, 640], [1038, 695], [1060, 763], [972, 728], [878, 693]], { x: 965, y: 655, size: 24 }),
  poly('A2', [[535, 708], [680, 695], [825, 708], [779, 865], [680, 856], [580, 865]], { x: 679, y: 768, size: 24 }),
  poly('A1', [[267, 800], [380, 750], [488, 716], [548, 888], [450, 920], [370, 960], [297, 1018], [270, 980], [262, 880]], { x: 400, y: 850, size: 24 }),
  poly('A3', [[862, 722], [985, 760], [1090, 805], [1095, 880], [1090, 960], [1060, 1022], [970, 958], [880, 915], [810, 893]], { x: 955, y: 855, size: 24 }),
  poly('B', [[35, 765], [110, 700], [200, 645], [318, 587], [322, 605], [270, 670], [240, 750], [222, 860], [222, 950], [235, 1012], [192, 1055], [140, 1000], [95, 930], [60, 850]], { x: 150, y: 820, size: 26 }),
  poly('C', [[1040, 598], [1110, 625], [1200, 680], [1325, 775], [1300, 860], [1260, 950], [1210, 1020], [1168, 1065], [1125, 1018], [1135, 940], [1135, 850], [1110, 760], [1080, 680], [1040, 610]], { x: 1215, y: 830, size: 26 })
];

/* ---------------- Štark Arena hall plan (Senidah, eFinity) ------------
 * Drawn after viagogo's map of Senidah's concert. eFinity names the stands
 * "A TRIBINE"... and sells PARTER and the two fan pits as standing areas
 * (no seat data). Its 125 bar tables (BARSKI STO 1..125) are one section
 * here, "Bar Table", as the extension already treats them: one row per
 * table, free only when all six seats are. The grid is laid out as on
 * viagogo: 1..25 along the stage, 101..125 at the back. */
const SENIDAH_SECTIONS = [
  poly('E TRIBINE', [[648, 140], [868, 48], [897, 140], [880, 155], [735, 205], [682, 213]], { x: 772, y: 140, size: 24 }),
  poly('F TRIBINE', [[893, 118], [1136, 118], [1133, 142], [897, 142]], { x: 1014, y: 130, size: 15 }),   // too narrow for a count: the sheet has it
  poly('F DOLE', [[755, 212], [880, 155], [1135, 155], [1265, 215], [1190, 210], [1110, 184], [905, 184], [790, 210]], { x: 1009, y: 169, size: 20 }),
  poly('G TRIBINE', [[1155, 48], [1365, 135], [1325, 205], [1300, 207], [1135, 142]], { x: 1250, y: 135, size: 24 }),
  poly('H TRIBINE', [[1365, 135], [1387, 140], [1567, 318], [1440, 388], [1415, 355], [1437, 318], [1325, 205]], { x: 1445, y: 262, size: 24, rotate: 45 }),
  poly('I TRIBINE', [[1567, 318], [1585, 325], [1665, 530], [1535, 566], [1465, 392], [1440, 388]], { x: 1560, y: 445, size: 24, rotate: 67 }),
  poly('J TRIBINE', [[1525, 580], [1665, 530], [1665, 798], [1525, 800]], { x: 1595, y: 670, size: 24 }),
  poly('K TRIBINE', [[1525, 808], [1665, 798], [1550, 1065], [1440, 995]], { x: 1550, y: 930, size: 24, rotate: -67 }),
  poly('L TRIBINE', [[1440, 995], [1550, 1065], [1355, 1265], [1315, 1180], [1420, 1075], [1395, 1035]], { x: 1432, y: 1128, size: 24, rotate: -45 }),
  poly('M TRIBINE', [[1315, 1180], [1355, 1265], [1110, 1360], [1095, 1268], [1215, 1230]], { x: 1222, y: 1272, size: 24 }),
  poly('N TRIBINE', [[875, 1268], [1095, 1268], [1110, 1362], [865, 1362]], { x: 988, y: 1316, size: 24 }),
  poly('N DOLE', [[740, 1195], [865, 1250], [1120, 1250], [1250, 1190], [1235, 1185], [1140, 1215], [860, 1220], [760, 1190]], { x: 995, y: 1233, size: 20 }),
  poly('O TRIBINE', [[668, 1183], [875, 1268], [865, 1362], [632, 1268]], { x: 757, y: 1275, size: 24 }),
  poly('P TRIBINE', [[448, 1068], [555, 993], [588, 1030], [555, 1063], [668, 1183], [632, 1268]], { x: 557, y: 1128, size: 24, rotate: 45 }),
  poly('A TRIBINE', [[348, 835], [485, 805], [555, 993], [448, 1068]], { x: 452, y: 935, size: 24, rotate: 67 }),
  poly('B TRIBINE', [[348, 570], [485, 582], [485, 805], [348, 835]], { x: 416, y: 700, size: 24 }),
  poly('C TRIBINE', [[460, 325], [568, 393], [485, 580], [350, 570]], { x: 460, y: 455, size: 24, rotate: -67 }),
  poly('D TRIBINE', [[460, 325], [645, 142], [682, 213], [580, 315], [608, 365], [568, 393]], { x: 570, y: 268, size: 24, rotate: -45 }),
  rect('PARTER', 618, 287, 785, 338, { size: 28 }),
  poly('FAN PIT DESNO', [[596, 840], [933, 840], [933, 1022], [747, 1022], [747, 1182], [596, 1083]], { x: 765, y: 935, size: 24 }),
  poly('FAN PIT LEVO', [[1040, 840], [1387, 840], [1387, 1053], [1235, 1182], [1235, 1022], [1040, 1022]], { x: 1212, y: 935, size: 24 }),
  { code: 'Bar Table', shape: 'grid', x: 619, y: 677, w: 794, h: 161, cols: 25, rows: 5,
    table: (row, col) => (4 - row) * 25 + col + 1, label: { x: 1016, y: 655, size: 22, rotate: 0 } }
];

/* ---------------- Istanbul Congress Center (Max Amini, Posttick) -------
 * Not drawn by hand: the outline of every section is the one posttick's own
 * seats.io chart gives it (drawing version 370 of the 15 December 2026 show),
 * in the chart's own units, stage at the top as on posttick. Posttick names
 * the sections "VIP A".."VIP C" and "Block A".."Block F"; the sector code
 * drops "Block " (sites/posttick.js shortSec), so the blocks are A..F here.
 * Each label sits in the middle of its section's seats. The 11-12 December
 * shows are in another hall (Lütfi Kırdar ICEC) with a chart of its own. */
const ICC_SECTIONS = [
  poly('VIP C', [[234, 196], [306, 207], [396, 218], [481, 228], [558, 234], [558, 866], [479, 862], [387, 855], [201, 832], [68, 632], [67, 460]], { x: 315, y: 543, size: 38 }),
  poly('VIP B', [[558, 234], [689, 242], [827, 244], [974, 241], [1065, 234], [1065, 905], [962, 910], [826, 913], [683, 911], [558, 905]], { x: 812, y: 553, size: 38 }),
  poly('VIP A', [[1390, 197], [1318, 208], [1227, 219], [1142, 228], [1065, 234], [1065, 866], [1145, 863], [1236, 855], [1423, 832], [1556, 632], [1557, 460]], { x: 1309, y: 544, size: 38 }),
  poly('C', [[534, 904], [432, 896], [260, 878], [90, 852], [-7, 1122], [10, 1374], [162, 1398], [312, 1415], [417, 1424], [471, 1256], [460, 1217], [502, 1081], [492, 1045]], { x: 262, y: 1140, size: 44 }),
  poly('B', [[1091, 904], [1041, 908], [939, 912], [848, 913], [743, 913], [635, 910], [535, 905], [492, 1045], [502, 1081], [460, 1217], [471, 1256], [417, 1424], [517, 1432], [671, 1439], [831, 1442], [986, 1439], [1133, 1431], [1208, 1424], [1155, 1256], [1165, 1217], [1123, 1081], [1133, 1045]], { x: 814, y: 1172, size: 44 }),
  poly('A', [[1092, 904], [1193, 896], [1366, 878], [1536, 851], [1632, 1121], [1616, 1374], [1463, 1397], [1313, 1415], [1209, 1424], [1155, 1255], [1165, 1217], [1124, 1081], [1134, 1045]], { x: 1364, y: 1140, size: 44 }),
  poly('F', [[10, 1375], [10, 1978], [114, 2070], [379, 2095], [436, 1923], [432, 1846], [465, 1752], [452, 1713], [483, 1610], [473, 1571], [521, 1432], [432, 1426], [290, 1413], [128, 1393]], { x: 256, y: 1745, size: 44 }),
  poly('E', [[519, 1432], [617, 1437], [745, 1442], [864, 1442], [955, 1440], [1036, 1437], [1106, 1433], [1152, 1571], [1142, 1610], [1174, 1712], [1161, 1751], [1193, 1846], [1190, 1922], [1257, 2129], [1138, 2139], [1026, 2144], [862, 2150], [754, 2150], [561, 2144], [369, 2130], [436, 1923], [432, 1846], [465, 1752], [452, 1713], [483, 1610], [473, 1571]], { x: 813, y: 1795, size: 44 }),
  poly('D', [[1616, 1374], [1616, 1978], [1511, 2070], [1246, 2095], [1190, 1922], [1193, 1846], [1161, 1751], [1174, 1712], [1142, 1610], [1152, 1571], [1106, 1433], [1193, 1426], [1335, 1412], [1497, 1392]], { x: 1371, y: 1743, size: 44 })
];

/* ---------------- Mitsubishi Electric Halle, Düsseldorf (Max Amini, Posttick)
 * Drawn like Istanbul: every outline is the one posttick's own seats.io chart
 * gives the section (drawing version 663 of the 4 January 2027 show), stage
 * at the top as on posttick, each label in the middle of its section's seats.
 * The chart's units are scaled by 0.6, so the hall (2574 x 2960 on the chart)
 * draws about as large as Istanbul and the badges read the same. Posttick
 * names the sections "Block A".."Block J", "Block 2".."Block 36" and the two
 * side benches "Sperrsitz links" / "Sperrsitz rechts"; the sector code drops
 * "Block " (sites/posttick.js shortSec). The chart draws each bench in two
 * pieces under one name; the extension scans them as one sector, so each is
 * one outline here. A bench is too narrow for a count: the sheet has it.
 * The floor shares A-F with Istanbul's blocks; the many other codes keep
 * the two halls apart (see matchVenue). */
const DUESSELDORF_SECTIONS = [
  /* the floor, stage end first */
  poly('A', [[439, 374], [744, 374], [744, 573], [439, 573]], { x: 591, y: 475, size: 44 }),
  poly('B', [[806, 374], [1111, 374], [1111, 573], [806, 573]], { x: 958, y: 475, size: 44 }),
  poly('C', [[439, 618], [744, 618], [744, 832], [439, 832]], { x: 592, y: 725, size: 44 }),
  poly('D', [[1111, 618], [806, 618], [806, 832], [1111, 832]], { x: 958, y: 725, size: 44 }),
  poly('E', [[439, 893], [744, 893], [744, 1170], [439, 1170]], { x: 592, y: 1031, size: 44 }),
  poly('F', [[1111, 893], [806, 893], [806, 1170], [1111, 1170]], { x: 958, y: 1031, size: 44 }),
  poly('G', [[439, 1226], [744, 1226], [744, 1363], [439, 1363]], { x: 556, y: 1293, size: 40 }),
  poly('H', [[1109, 1226], [804, 1226], [804, 1363], [1109, 1363]], { x: 992, y: 1293, size: 40 }),
  poly('J', [[1044, 1745], [498, 1744], [498, 1422], [1044, 1422]], { x: 770, y: 1589, size: 44 }),
  /* the inner side blocks, left then right */
  poly('2', [[237, 325], [395, 325], [396, 584], [238, 585]], { x: 319, y: 452, size: 40 }),
  poly('3', [[394, 840], [237, 840], [238, 634], [394, 634]], { x: 313, y: 738, size: 40 }),
  poly('4', [[395, 1162], [237, 1162], [237, 908], [394, 908]], { x: 313, y: 1034, size: 40 }),
  poly('5', [[395, 1512], [238, 1512], [238, 1258], [395, 1257]], { x: 314, y: 1387, size: 40 }),
  poly('22', [[1154, 325], [1312, 325], [1313, 585], [1156, 584]], { x: 1236, y: 452, size: 40 }),
  poly('23', [[1156, 634], [1313, 634], [1313, 840], [1156, 840]], { x: 1237, y: 737, size: 40 }),
  poly('24', [[1156, 908], [1313, 908], [1313, 1162], [1156, 1162]], { x: 1237, y: 1033, size: 40 }),
  poly('25', [[1155, 1511], [1312, 1511], [1313, 1257], [1156, 1257]], { x: 1235, y: 1387, size: 40 }),
  /* the outer stands along the walls, left then right */
  poly('11', [[1, 1], [175, 1], [175, 191], [62, 191], [62, 248], [1, 248]], { x: 73, y: 108, size: 40 }),
  poly('12', [[1, 248], [62, 248], [62, 308], [175, 308], [175, 566], [22, 566], [1, 566]], { x: 74, y: 424, size: 40 }),
  poly('13', [[1, 566], [175, 566], [176, 822], [61, 822], [61, 896], [1, 896]], { x: 79, y: 709, size: 40 }),
  poly('14', [[1, 896], [61, 896], [61, 925], [176, 925], [176, 1222], [22, 1222], [1, 1222], [1, 1139]], { x: 79, y: 1073, size: 40 }),
  poly('15', [[1, 1222], [22, 1222], [176, 1222], [176, 1440], [62, 1440], [62, 1604], [40, 1604], [40, 1617], [1, 1618], [1, 1440]], { x: 68, y: 1381, size: 40 }),
  poly('16', [[173, 1559], [62, 1559], [62, 1583], [62, 1604], [40, 1604], [40, 1617], [1, 1618], [1, 1684], [82, 1775], [212, 1766], [234, 1630]], { x: 122, y: 1671, size: 40 }),
  poly('31', [[1544, 1], [1370, 1], [1370, 191], [1482, 191], [1483, 248], [1544, 248]], { x: 1471, y: 107, size: 40 }),
  poly('32', [[1544, 248], [1483, 248], [1483, 307], [1369, 307], [1369, 566], [1522, 566], [1543, 566]], { x: 1470, y: 423, size: 40 }),
  poly('33', [[1543, 566], [1369, 566], [1369, 821], [1484, 821], [1484, 895], [1544, 895]], { x: 1466, y: 707, size: 40 }),
  poly('34', [[1544, 895], [1484, 895], [1484, 925], [1369, 925], [1368, 1221], [1522, 1221], [1544, 1221], [1544, 1138]], { x: 1466, y: 1073, size: 40 }),
  poly('35', [[1544, 1221], [1522, 1221], [1368, 1221], [1368, 1439], [1483, 1439], [1483, 1603], [1504, 1603], [1505, 1616], [1544, 1616], [1544, 1439]], { x: 1476, y: 1379, size: 40 }),
  poly('36', [[1371, 1558], [1482, 1558], [1483, 1582], [1483, 1603], [1504, 1603], [1505, 1616], [1544, 1616], [1544, 1682], [1463, 1775], [1332, 1765], [1310, 1630]], { x: 1421, y: 1670, size: 40 }),
  /* the side benches, one seat wide, each of the chart's two pieces joined */
  poly('Sperrsitz links', [[185, 2], [200, 2], [202, 362], [203, 1558], [185, 1558], [185, 362]], { x: 193, y: 784, size: 15, rotate: -90 }),
  poly('Sperrsitz rechts', [[1343, 1], [1359, 1], [1359, 362], [1361, 1557], [1343, 1557], [1342, 362]], { x: 1351, y: 785, size: 15, rotate: 90 })
];

/* ---------------- CCH - Congress Center Hamburg (Max Amini, Posttick) --
 * Drawn like Istanbul and Düsseldorf: every outline is the one posttick's own
 * seats.io chart gives the section (drawing version 119 of the 11 January
 * 2027 show), stage at the bottom as on posttick, each label in the middle of
 * its section's seats (a Seitenrang's higher up its arm, where the arm is
 * straight and wide enough). The chart is drawn on two floors, which posttick
 * stacks: "Parkett" (Parkett and Hochparkett, by the stage) and "Rang" (the
 * balcony along the back and both sides). Here they sit side by side, Parkett
 * on the left and Rang on the right, each in the same hall outline with its
 * stage, so the balcony reads where it is. The chart's units are scaled by
 * 0.5 (each floor is 1614 x 2441 on the chart) and the Rang floor moved 880
 * to the right. Posttick's section names are the sector codes as they are
 * ("Parkett Links"... no "Block " to drop); none is another hall's. */
const CCH_SECTIONS = [
  /* the Parkett floor, on the left: the floor by the stage, then the raised rows behind it */
  poly('Parkett Links', [[482, 975], [556, 573], [795, 656], [597, 1028]], { x: 609, y: 794, size: 30, rotate: 19 }),
  poly('Parkett Mitte', [[482, 975], [312, 975], [244, 573], [556, 573]], { x: 396, y: 780, size: 28 }),
  poly('Parkett Rechts', [[311, 974], [244, 572], [9, 648], [183, 1031]], { x: 180, y: 784, size: 30, rotate: -19 }),
  poly('Hochparkett Mitte', [[244, 573], [244, 131], [555, 132], [556, 573]], { x: 396, y: 350, size: 28 }),
  /* the side ones are tall and narrow: the name runs up the section, its count and price dots
   * beside it (towards the middle), the ticket badge at the top */
  poly('Hochparkett Links', [[556, 580], [795, 663], [770, 207], [555, 139]], { x: 660, y: 404, size: 28, rotate: 90, bx: 600, by: 250 }),
  poly('Hochparkett Rechts', [[244, 572], [9, 648], [29, 200], [244, 132]], { x: 140, y: 394, size: 28, rotate: -90, bx: 205, by: 250 }),
  /* the Rang floor, on the right: the balcony at the back, and down each side */
  poly('Rang Rechts', [[883, 335], [1015, 277], [1128, 253], [1151, 254], [1151, 1], [1128, 2], [886, 73]], { x: 1011, y: 156, size: 30 }),
  poly('Rang Mitte', [[1151, 254], [1416, 254], [1416, 1], [1151, 1]], { x: 1284, y: 173, size: 30 }),
  poly('Rang Links', [[1684, 335], [1552, 277], [1439, 253], [1416, 253], [1416, 1], [1439, 1], [1681, 73]], { x: 1556, y: 155, size: 30 }),
  /* down each side: the label in the straight upper part of the arm (the seats' middle is at the bend) */
  poly('Seitenrang Rechts', [[1002, 817], [1065, 789], [949, 526], [991, 499], [991, 288], [883, 335], [881, 553]], { x: 915, y: 440, size: 22, rotate: -90, bx: 962, by: 345 }),
  poly('Seitenrang Links', [[1565, 817], [1503, 789], [1618, 525], [1576, 499], [1576, 287], [1684, 335], [1687, 553]], { x: 1652, y: 440, size: 22, rotate: 90, bx: 1605, by: 345 })
];
/* the hall: every section of both floors and the stage, about 15 units out */
const CCH_HALL = [[-15, 554], [-12, 335], [-9, 62], [246, -13], [271, -14], [536, -15], [561, -14], [816, 62], [819, 334], [822, 554],
  [810, 667], [608, 1177], [396, 1236], [172, 1175], [-6, 651]];
const CCH_STAGE = [[597, 1028], [597, 1165], [396, 1221], [183, 1163], [183, 1031], [311, 974], [482, 975]];
const CCH_RANG = 880;                               // how far right the Rang floor is drawn
const shifted = (points, dx) => points.map(([x, y]) => [x + dx, y]);
const ring = points => 'M ' + points.map(p => p.join(' ')).join(' L ') + ' Z';

export const VENUES = [{
  id: 'air-albania',
  name: 'Air Albania Stadium',
  names: ['Air Albania'],                         // as eBileta writes the venue: "AIR ALBANIA STADIUM"
  sites: ['ebileta'],
  viewBox: [-10, 140, W + 20, 990],
  outline: `M 0 1015 L 0 330 C 0 205 110 150 290 150 L ${W - 290} 150 C ${W - 110} 150 ${W} 205 ${W} 330 L ${W} 1015 L ${W - 255} 1110 L 255 1110 Z`,
  pitch: { x: 251, y: 394, w: 850, h: 562 },
  sections: AIR_ALBANIA_SECTIONS,
  /* sectors eBileta sells here that the drawing has no place for */
  offMap: ['V VIP', 'SKYBOX', 'MEDIA', 'TETRAPLEGJIK N', 'TETRAPLEGJIK S', 'TETRAPLEGJIK V']
}, {
  id: 'kongreseve',
  name: 'Pallati i Kongreseve',
  names: ['Kongreseve'],
  sites: ['posttick'],
  viewBox: [-10, 150, 1390, 1035],
  outline: 'M 465 168 L 905 173 L 1032 207 L 1190 365 C 1270 540 1330 680 1358 775 C 1320 900 1260 1010 1195 1085 L 845 1168 L 510 1168 L 165 1075 C 90 990 30 880 5 765 C 60 610 120 470 180 340 L 335 198 Z',
  stage: { x: 522, y: 977, w: 309, h: 160, label: 'SKENA' },
  sections: KONGRESEVE_SECTIONS,
  offMap: []
}, {
  id: 'istanbul-congress-center',
  name: 'Istanbul Congress Center',
  names: ['Istanbul Congress Center'],
  sites: ['posttick'],
  viewBox: [-45, -30, 1715, 2220],
  /* the sections' own outer edges, 20-30 units out */
  outline: 'M 240 -15 L 1370 -15 L 1405 180 L 1582 452 L 1581 640 L 1556 838 L 1657 1118 L 1641 1383 L 1641 1989 L 1523 2093 L 1281 2117 L 1286 2152 L 1140 2164 L 1027 2169 L 862 2175 L 754 2175 L 559 2169 L 337 2153 L 350 2119 L 103 2094 L -15 1989 L -15 1384 L -32 1120 L 72 829 L 43 638 L 42 452 L 220 178 Z',
  stage: { x: 268, y: 1, w: 1073, h: 147, label: 'STAGE' },
  sections: ICC_SECTIONS,
  offMap: []
}, {
  id: 'mitsubishi-electric-halle',
  name: 'Mitsubishi Electric Halle',
  names: ['Mitsubishi Electric Halle'],
  sites: ['posttick'],
  viewBox: [-40, -30, 1625, 1850],
  /* the sections' own outer edges, about 15 units out; the back corners cut off */
  outline: 'M -15 -15 L 1559 -15 L 1559 1690 L 1470 1792 L 1325 1782 L 1060 1762 L 485 1762 L 220 1782 L 75 1792 L -15 1690 Z',
  stage: { x: 225, y: 62, w: 1097, h: 212, label: 'STAGE' },
  sections: DUESSELDORF_SECTIONS,
  offMap: []
}, {
  id: 'cch-hamburg',
  name: 'CCH - Congress Center Hamburg',
  names: ['CCH - Congress Center Hamburg', 'Congress Center Hamburg'],
  sites: ['posttick'],
  viewBox: [-45, -100, 1777, 1360],
  /* the same hall twice: the Parkett floor on the left, the Rang floor on the right */
  outline: `${ring(CCH_HALL)} ${ring(shifted(CCH_HALL, CCH_RANG))}`,
  stage: [
    { points: CCH_STAGE, label: 'STAGE', lx: 390, ly: 1105 },
    { points: shifted(CCH_STAGE, CCH_RANG), label: 'STAGE', lx: 390 + CCH_RANG, ly: 1105 }
  ],
  texts: [{ x: 403, y: -55, text: 'PARKETT', size: 40 }, { x: 403 + CCH_RANG, y: -55, text: 'RANG', size: 40 }],
  sections: CCH_SECTIONS,
  offMap: []
}, {
  id: 'senidah-arena',
  name: 'Senidah arena',
  names: ['Stark Arena', 'Štark Arena'],
  sites: ['efinity'],
  viewBox: [280, -10, 1460, 1400],
  outline: 'M 850 0 L 1170 0 L 1415 100 L 1630 305 L 1717 515 L 1717 800 L 1605 1085 L 1380 1310 L 1110 1382 L 865 1382 L 605 1310 L 407 1110 L 297 855 L 297 568 L 405 305 L 610 100 Z',
  stage: { points: [[933, 840], [1040, 840], [1040, 1022], [1235, 1022], [1235, 1182], [747, 1182], [747, 1022], [933, 1022]], label: 'STAGE', lx: 990, ly: 1100 },
  sections: SENIDAH_SECTIONS,
  covered: /^BARSKI\s+STO\b/i,                       // every table is a cell of the Bar Table grid
  offMap: []
}];

/* The venue an event is played in, known from its sectors. Any of these says so:
 *  - most of a drawing's section codes are among the event's sector codes,
 *    and they are not a small part of the event's own (Düsseldorf has
 *    Istanbul's A-F, but 25 more of its own: it is not Istanbul);
 *  - nearly all of the event's sectors are this drawing's (and a fair number
 *    of them): eBileta drops sectors a few days after they sell out, so a
 *    stadium half sold out no longer lists most of its drawing;
 *  - the event's venue or title names the place.
 * Once known on this device, an event keeps its venue, so further removals
 * can never take the map away. Works for any eBileta event at Air Albania,
 * whatever its title. */
const KEEP = 'sk.venue.';
function remembered(key) {
  try { return key && typeof localStorage !== 'undefined' ? localStorage.getItem(KEEP + key) : null; } catch (e) { return null; }
}
function remember(key, id) {
  try { if (key && typeof localStorage !== 'undefined' && localStorage.getItem(KEEP + key) !== id) localStorage.setItem(KEEP + key, id); } catch (e) { /* private mode */ }
}

export function venueFor(event) {
  if (!event) return null;
  /* the team's venue names its drawing (Settings → Venues, Drawn map): that
   * decides, exactly; the guessing below is for events with none */
  const mapId = event.venue && (event.venue.mapId || event.venue.map_id);
  const drawn = mapId ? VENUES.find(v => v.id === mapId) : null;
  if (drawn) return drawn;
  if (!event.sectors || !event.sectors.length) return null;
  const forSite = VENUES.filter(v => !(v.sites && event.site && !v.sites.includes(event.site)));   // an "A1" on another site is another hall
  const found = matchVenue(event, forSite) || forSite.find(v => v.id === remembered(event.key)) || null;
  if (found) remember(event.key, found.id);
  return found;
}

function matchVenue(event, venues) {
  const N = SK.util.normKey;
  const codes = new Set(event.sectors.map(s => N(s.code)));
  const info = event.info || {};
  const where = N(`${info.venue || ''} ${event.title || ''}`);
  for (const v of venues) {
    const drawn = new Set(v.sections.map(s => N(s.code)));
    const hit = [...codes].filter(c => drawn.has(c)).length;
    const aside = new Set((v.offMap || []).map(N));
    const own = new Set(event.sectors.filter(s => !aside.has(N(s.code)) && !(v.covered && v.covered.test(String(s.code)))).map(s => N(s.code))).size;
    if (hit >= v.sections.length * 0.6 && hit >= own * 0.5) return v;
    if (hit >= Math.max(4, v.sections.length * 0.2) && hit >= own * 0.9) return v;
    if (hit && (v.names || []).some(n => where.includes(N(n)))) return v;
  }
  return null;
}
