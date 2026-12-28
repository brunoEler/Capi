// A Capi, de perfil e nadando. A linha d'agua fica em y=80: o que passa dela some na agua.
// data-humor muda so a palpebra e a laranja: calma, atenta, baixa (sem laranja), dormindo.
function capiSVG(humor = 'calma', extra = '') {
  return `<svg class="capi ${extra}" data-humor="${humor}" viewBox="0 0 160 96" aria-hidden="true">
<g class="p-corpo">
  <path class="k1" d="M2 100C5 70 24 58 45 58C56 58 61 51 65 40C69 29 79 25 91 26C107 27 121 31 135 34C144 36 148 43 148 53C148 65 143 72 131 73C118 74 110 80 110 98C110 122 104 140 84 145C70 149 34 149 20 141C4 132 0 116 2 100Z"/>
  <path class="k2" d="M106 100C109 80 118 74 131 73C143 72 148 65 148 53C140 62 128 64 116 64C98 64 88 76 90 98C92 116 102 126 107 118Q110 110 106 100Z"/>
  <path class="k2" d="M84 126C92 122 101 124 104 131C106 139 100 144 91 144C82 144 78 131 84 126ZM30 130C40 126 50 129 52 136C54 144 46 148 36 147C26 146 22 134 30 130Z"/>
  <g class="p-orelha"><path class="k2" d="M69 33C64 24 67 15 75 15C83 15 86 23 82 31Z"/></g>
  <path class="k3" d="M137 42.500q4-1.500 5 1.500q-3 2-5-1.500Z"/><path class="risco p-boca" d="M146 59Q137 65 126 59.500"/>
  <g class="p-olho"><ellipse class="k3" cx="106" cy="40" rx="3.600" ry="4"/><circle cx="107.200" cy="38.600" r="1.100" fill="#fff"/></g>
  <path class="meia risco" d="M100.500 38.500Q104 34.500 110.500 36.500"/><path class="fecha risco" d="M101.500 40Q106 43.500 111 40.500"/>
  <g class="laranja"><circle cx="93" cy="15.500" r="10.500" fill="#e9822b"/><path fill="#cf6a18" d="M102.500 11a10.500 10.500 0 0 1-17 12c8 2 16-3 17-12Z"/><path fill="#4d6b3c" d="M93 6c2-5 7-6 11-4c-2 4-6 6-11 4Z"/></g>
</g></svg>`;
}
const marca = '<span class="marca" role="img" aria-label="Capi"><span aria-hidden="true">cap<i>ı</i></span></span>';
if (typeof module !== 'undefined') module.exports = { capiSVG, marca };
